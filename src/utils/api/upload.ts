import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { stringify } from 'qs';

import Item from '../../Item';
import { WbeditentityResponse } from '../../types/apiResponse';
import { WbeditentityResponseSchema } from '../../schemas/wikidata';
import { StatementChange } from '../diff/statementsDiff';
import isStatementChange from '../guards/Changes';
import type { AliasesPlus, LabelsPlus, StatementMapPlus, UploadFormat } from '../../types/uploadFormat';
import { QString } from '../../types/strings';
import { arrayEqualWith } from '../arrayEqual';
import type { DescriptionChange } from '../diff/descriptionDiff';
import { LabelChange } from '../diff/labelDiff';
import { SiteLinkChange } from '../diff/siteLinkDiff';
import { AuthProvider } from '../../auth/types';
import OAuthAuth from '../../auth/OAuthAuth';
import { APIError } from '../../auth/errors';
import type { MergeConflict } from '../merge/conflicts';
import { rememberOriginal } from '../merge/history';
import requireUserAgent from '../requireUserAgent';
import mergeItems, { copyItem, findNewest, validateStatementIds } from '../merge/mergeItems';

import callServer, { throwAPIError } from './callServer';
import requestItem from './request';
import requireOrigin from './requireOrigin';

/**
 * API Documentation is scarce, so here is a semi-comprehensive list of all pages that contain information about the API:
 * - https://www.mediawiki.org/wiki/Wikibase/API
 * - https://www.wikidata.org/w/api.php?action=help&modules=wbeditentity
 * - https://github.com/wikimedia/mediawiki-extensions-Wikibase/blob/master/repo/tests/phpunit/includes/Api/EditEntityTest.php
 * -- (tests are a good source of information)
 * - https://phabricator.wikimedia.org/diffusion/EWBA/browse/master/docs/change-op-serializations.wiki;d8911d30badb0df2ae9266b72e321e65fb46b998
 * -- seems outdated but is still a good source of information
 *
 * See https://phabricator.wikimedia.org/T22814 and https://noc.wikimedia.org/conf/highlight.php?file=CommonSettings.php#:~:text=%24wgCrossSiteAJAXdomains
 * for more information about CORS and why the Wikimedia servers block CORS requests from non-Wikimedia domains.
 */

interface CommonUploadOptions {
    summary: string; // The summary for the edit (displayed in the history of Wikidata)
    tags?: string[]; // The tags for the edit (displayed in the history of Wikidata)

    maxLag?: number; // The max lag in seconds for the API request (see https://www.mediawiki.org/wiki/Manual:Maxlag_parameter)

    server?: string; // The API endpoint to use (defaults to Wikidata)
    /**
     * Required in a browser, where the server has to allow requests from your web app (CORS).
     * Use `'*'` for an anonymous upload, or the address of your web app. It is ignored with `OAuthAuth`,
     * which does not need it.
     */
    origin?: string;

    axiosOptions?: AxiosRequestConfig; // The options to pass to axios
}

/** How to deal with edits that others made. */
type ConflictOptions = {
    /**
     * Only upload if this is still the latest revision, instead of merging with newer ones.
     * Otherwise the upload fails with the `apiCode` `editconflict`, and is not retried.
     */
    baseRevisionId?: number;
    force?: false;
} | {
    baseRevisionId?: never;
    /**
     * Upload even if there are conflicts. Our version then wins every conflict that has no choice.
     * Edits by others that do not conflict with ours are still kept.
     */
    force: boolean;
};

/** Upload settings with mutually exclusive authenticated and anonymous sessions. */
export type UploadOptions = CommonUploadOptions & ConflictOptions & (
    | {
        auth: AuthProvider;
        anonymous?: false;
        /** Require a registered user or bot account for this authenticated edit. */
        assert?: 'user' | 'bot';
        /** Ignored, because the provider supplies the user agent. */
        userAgent?: string;
    }
    | {
        auth?: never;
        anonymous: true;
        /** Require an anonymous session for this edit. */
        assert?: 'anon';
        /** Identifies your application to the server, such as `my-app/1.0 (me@example.com)`. */
        userAgent: string;
    }
);

/** The item was uploaded. */
export interface UploadedResult {
    status: 'uploaded';
    /** The item as it was saved, including the edits of others. Continue editing this one. */
    item: Item;
}

/** Nothing was uploaded, because others changed the same parts of the item. */
export interface ConflictResult {
    status: 'conflict';
    /** The conflicts that need a choice. There is at least one. */
    conflicts: MergeConflict[];
}

/** The result of an upload. Check `status` to find out which one. */
export type UploadResult = UploadedResult | ConflictResult;

type AuthMethod = 'auth' | 'anonymous';

/** How often an upload is merged and sent again when someone else edits the item at the same moment. */
const maxRetries = 3;

/**
 * Generates the URL for the API request.
 * @private
 * @param {string} server The server to request from
 * @param {boolean} isNewItem If the item is new or not
 * @param {string} [origin] The origin to use for the API calls, aka the "domain" of the web app (only needed for CORS)
 * @returns {string} The URL to request from
 * @example
 *     const url = generateURL('https://www.wikidata.org');
 *    // url = 'https://www.wikidata.org/w/api.php?action=wbeditentity&format=json'
 *    const url = generateURL('https://wiki.openstreetmap.org');
 *   // url = 'https://wiki.openstreetmap.org/w/api.php?action=wbeditentity&format=json'
 */
export function generateURL(server: string, isNewItem: boolean, origin?: string): string {
    const serverDomain = new URL(server);
    const base = `${serverDomain.origin}/w/api.php`;

    const urlParameters = {
        action: 'wbeditentity',
        format: 'json',

        // You need to include this if the item is new
        new: isNewItem ? 'item' : undefined,
        origin: origin ?? undefined
    };

    return `${base}?${stringify(urlParameters, { arrayFormat: 'repeat' })}`;
}

/**
 * Wikibase updates statements by ID and creates one for each entry without an ID.
 * Keep edits to existing statements first, followed by additions and then removal markers.
 * A move to another property is an addition without the old ID and a removal under the old property.
 *
 * @param changes The statement changes from the latest revision to the merged item.
 * @returns Only the affected statements, grouped by property.
 * @example
 *     const claims = changedStatements(diffs.filter(isStatementChange));
 */
function changedStatements(changes: StatementChange[]): StatementMapPlus {
    const claims: StatementMapPlus = {};
    const order = { update: 0, add: 1, remove: 2 };
    changes.sort((a, b) => order[a.action] - order[b.action]);

    for (const change of changes) {
        if (change.new) {
            const property = change.new.mainsnak.property;
            claims[property] ??= [];
            claims[property].push(change.new);
        } else if (change.old?.id) {
            const property = change.old.mainsnak.property;
            claims[property] ??= [];
            claims[property].push({ id: change.old.id, remove: '' });
        }
    }
    return claims;
}

/**
 * Wikibase replaces the aliases of a language with the plain entries it receives.
 * Compare the lists in order because Item.diff() ignores reordering. If no aliases remain,
 * send explicit removals for that language.
 *
 * @see https://github.com/wikimedia/mediawiki-extensions-Wikibase/blob/master/repo/includes/ChangeOp/Deserialization/AliasesChangeOpDeserializer.php
 * @param latest The item on the server.
 * @param item The merged item.
 * @returns The complete alias lists for changed languages and any removals.
 * @example
 *     const aliases = changedAliases(latest, merged);
 */
function changedAliases(latest: Item, item: Item): AliasesPlus {
    const aliases: AliasesPlus = {};
    const languages = new Set([...latest.aliases, ...item.aliases].map(({ language }) => language));

    for (const language of languages) {
        const before = latest.aliases.filter((alias) => alias.language === language);
        const after = item.aliases.filter((alias) => alias.language === language);
        if (arrayEqualWith(before, after, (a, b) => a.equals(b))) continue;

        aliases[language] = after.length > 0
            ? after.map((alias) => alias.toJSON())
            : [...new Set(before.map((alias) => alias.value))].map((value) => ({ language, value, remove: '' }));
    }
    return aliases;
}

/**
 * An empty value removes the label or description in that language.
 *
 * @param changes Changes to either the labels or the descriptions.
 * @returns The affected languages and their new values.
 * @example
 *     const labels = changedTerms(diffs.filter((change) => change.type === 'label'));
 */
function changedTerms(changes: (LabelChange | DescriptionChange)[]): LabelsPlus {
    const terms: LabelsPlus = {};
    for (const change of changes) {
        if (change.new) terms[change.new.language] = change.new;
        if (change.old && change.action === 'remove') {
            const { language } = change.old;
            terms[language] = { language, value: '' };
        }
    }
    return terms;
}

/**
 * An empty title removes the sitelink for that site.
 *
 * @param changes The changes to the sitelinks.
 * @returns Only the affected sites and their new sitelinks.
 * @example
 *     const sitelinks = changedSitelinks(diffs.filter((change) => change.type === 'siteLink'));
 */
function changedSitelinks(changes: SiteLinkChange[]): UploadFormat['sitelinks'] {
    const sitelinks: UploadFormat['sitelinks'] = {};
    for (const change of changes) {
        if (change.new) sitelinks[change.new.site] = change.new;
        if (change.old && change.action === 'remove') {
            const { site } = change.old;
            sitelinks[site] = { site, title: '' };
        }
    }
    return sitelinks;
}

/**
 * @private
 * @param {UploadOptions} options The options used to configure the upload
 * @throws {Error} If no authentication method is provided or conflicting options are set
 * @returns {AuthMethod} The method used for authentication
 */
export function validateAuthentication(options: UploadOptions): AuthMethod {
    if (options.anonymous && options.auth) {
        throw new Error('Don\'t provide auth if you want to upload anonymously.');
    }

    if (options.anonymous) {
        if (options.assert !== undefined && options.assert !== 'anon') {
            throw new TypeError('Anonymous uploads only support assert: "anon".');
        }
        return 'anonymous';
    }

    if (options.auth) {
        if (options.assert !== undefined && options.assert !== 'user' && options.assert !== 'bot') {
            throw new TypeError('Authenticated uploads only support assert: "user" or "bot".');
        }
        return 'auth';
    }

    throw new Error('Provide an AuthProvider through auth, or set anonymous to true.');
}

/**
 * Generates the data to upload to the Wikidata API.
 * For an existing item, omitted parts stay untouched. Removals need explicit markers.
 *
 * @private
 * @param latest The item on the server. Ignored when creating a new item.
 * @param item The item as it should become.
 * @returns The data to upload.
 * @example
 *     const data = generateUploadData(latest, merged);
 */
export function generateUploadData(latest: Item, item: Item): UploadFormat {
    if (!isExistingItem(item)) return item.toJSON();

    const diffs = latest.diff(item);
    return {
        type: item.type,
        id: item.id,
        labels: changedTerms(diffs.filter((change) => change.type === 'label')),
        descriptions: changedTerms(diffs.filter((change) => change.type === 'description')),
        aliases: changedAliases(latest, item),
        claims: changedStatements(diffs.filter(isStatementChange)),
        sitelinks: changedSitelinks(diffs.filter((change) => change.type === 'siteLink'))
    };
}

/**
 * Rejects a base revision for items that do not exist yet, or together with force.
 *
 * @param item The item to upload.
 * @param options The options for uploading.
 * @param [options.baseRevisionId] The caller's reviewed revision.
 * @param [options.force] Whether to upload despite conflicts.
 * @throws {TypeError} If a new item has a base revision, or the options contradict each other.
 * @example
 *     validateBaseRevisionId(existingItem, { baseRevisionId: 123 });
 */
function validateBaseRevisionId(item: Item, { baseRevisionId, force }: ConflictOptions): void {
    if (baseRevisionId !== undefined && force) {
        throw new TypeError('baseRevisionId rejects newer edits and force overrules them, so use only one of them.');
    }
    if (baseRevisionId !== undefined && !item.id) {
        throw new TypeError('baseRevisionId can only be used with an existing item that has an ID.');
    }
}

/**
 * Checks if an item exists on the server.
 *
 * @param item The item.
 * @returns True if the item has an ID.
 * @example
 *     if (isExistingItem(item)) await requestItem(item.id);
 */
function isExistingItem(item: Item): item is Item & { id: QString } {
    return item.id !== undefined;
}

/** The authenticated connection that an upload is sent over. */
interface Session {
    csrfToken: string;
    axiosInstance: AxiosInstance;
    server: string;
    userAgent: string;
    /** Undefined when it is not needed. */
    origin: string | undefined;
}

/**
 * Sends an edit to the server.
 *
 * @param data The data to upload.
 * @param baseRevisionId The revision that the data is based on, or undefined for a new item.
 * @param options The options for uploading.
 * @param session The connection to use.
 * @throws {IWFError} If the server rejects the edit.
 * @returns The item as it was saved.
 * @example
 *     const saved = await sendEdit(data, latest.lastrevid, options, session);
 */
async function sendEdit(
    data: UploadFormat,
    baseRevisionId: number | undefined,
    options: UploadOptions,
    session: Session
): Promise<Item> {
    const { csrfToken, axiosInstance, server, userAgent, origin } = session;
    const parameters = {
        tags: options.tags,
        data: JSON.stringify(data),
        id: data.id,
        summary: options.summary,
        token: csrfToken,
        maxlag: options.maxLag,
        baserevid: baseRevisionId,
        assert: options.assert
    };

    const postString = stringify(parameters, { arrayFormat: 'repeat' });

    const isNewItem = data.id === undefined;
    const url = generateURL(server, isNewItem, origin);

    const editEntityConfig: AxiosRequestConfig = {
        ...options.axiosOptions,
        method: 'POST',
        url,
        data: postString,
        headers: {
            ...options.axiosOptions?.headers,
            'User-Agent': userAgent
        }
    };

    const response = await callServer(
        'The upload', () => axiosInstance<WbeditentityResponse>(editEntityConfig)
    );
    const { data: responseData } = response;

    throwAPIError(response, 'The upload was rejected by the API.');

    if (
        responseData?.success !== 1
        || responseData.error !== undefined
        || typeof responseData.entity !== 'object'
        || !responseData.entity
        || Array.isArray(responseData.entity)
    ) {
        throw new APIError('The upload returned an invalid or unsuccessful API response.');
    }

    try {
        return rememberOriginal(new Item(WbeditentityResponseSchema.parse(responseData).entity));
    } catch {
        // The reason is left out, because it may repeat parts of the response
        throw new APIError(
            'The item was saved, but the server returned it with data that iwf does not support. Do not upload it again.'
        );
    }
}

/**
 * Merges an existing item with the latest version on the server, and uploads the result.
 *
 * @param item A copy of the item to upload.
 * @param owner The item of the caller, which remembers the choices.
 * @param options The options for uploading.
 * @param session The connection to use.
 * @param retriesLeft How often to try again when someone else edits the item at the same moment.
 * @returns The saved item, or the conflicts.
 * @example
 *     const result = await uploadExistingItem(copyItem(item), item, options, session);
 */
async function uploadExistingItem(
    item: Item & { id: QString },
    owner: Item,
    options: UploadOptions,
    session: Session,
    retriesLeft = maxRetries
): Promise<UploadResult> {
    const { baseRevisionId, force } = options;
    const { server, userAgent } = session;
    const current = await requestItem(item.id, { server, userAgent });
    if (current.id !== item.id) {
        throw new APIError(
            `${item.id} now redirects to ${current.id}, so nothing was uploaded. Edit ${current.id} instead.`,
            'unresolved-redirect'
        );
    }
    const latest = findNewest(item, current);

    if (baseRevisionId !== undefined && latest.lastrevid !== baseRevisionId) {
        throw new APIError('The item changed since the reviewed revision. Fetch and review it again.', 'editconflict');
    }

    const { merged, conflicts } = mergeItems(item, latest, { baseRevisionId, force, owner });
    if (conflicts.length > 0) return { status: 'conflict', conflicts };

    try {
        const saved = await sendEdit(generateUploadData(latest, merged), latest.lastrevid, options, session);
        return { status: 'uploaded', item: saved };
    } catch (error) {
        const isEditConflict = error instanceof APIError && error.apiCode === 'editconflict';
        if (!isEditConflict || baseRevisionId !== undefined || retriesLeft === 0) throw error;
        return uploadExistingItem(item, owner, options, session, retriesLeft - 1);
    }
}

/**
 * Uploads an Item to a Wikibase instance (e.g., Wikidata)
 *
 * An existing item is first compared with the latest version on the server, and merged with the edits that
 * others made since you fetched it:
 *
 * - What only you changed is uploaded, and what only others changed is kept.
 * - Changing aliases sends the complete merged list for that language, including its order.
 * - A part is only removed if you removed it.
 * - The same change on both sides is fine, and a statement that both sides added is added once.
 * - When both sides changed the same statement, label, description or sitelink in different ways, or one
 *   changed what the other removed, that is a conflict. A statement counts as a whole, including its rank,
 *   qualifiers and references. Aliases never conflict.
 *
 * If there are conflicts, nothing is uploaded and they are returned. Resolve them with `useMine()`,
 * `useTheirs()` or `use()`, and upload the same item again. Use `checkForConflicts()` to check beforehand.
 *
 * Edit an item that comes from `requestItem()` or `upload()`, because it remembers how it was fetched.
 * Store unfinished edits with `item.toSaved()`. For any other existing item, such as one made with
 * `new Item(item.toJSON())`, it is unknown who made a difference. Unless the item did not change since its
 * `lastrevid`, every existing part that differs from the server or that it lacks is then a conflict.
 *
 * Continue with the returned item after an upload, because the uploaded one does not change.
 *
 * @param item The item you want to upload to Wikidata
 * @param options The options for uploading
 * @param options.summary The summary for the edit (displayed in the history of Wikidata)
 * @param [options.tags] The tags for the edit (displayed in the history of Wikidata)
 * @param [options.auth] The authentication provider to use
 * @param [options.anonymous] If true, the upload will be anonymous
 * @param [options.force] If true, your version wins every conflict without a choice. Edits by others that do not
 * conflict are kept. If it is unknown how your item was fetched, nothing is removed.
 * @param [options.baseRevisionId] Only upload if this is still the latest revision, instead of merging
 * @param [options.maxLag] The max lag in seconds for the API request (see https://www.mediawiki.org/wiki/Manual:Maxlag_parameter)
 * @param [options.assert] Session assertion sent to the API (user, bot, or anon)
 * @param [options.server] The API endpoint to use (defaults to Wikidata)
 * @param [options.origin] Required in a browser: `'*'` for an anonymous upload, or the address of your web app.
 * It is not needed with `OAuthAuth`.
 * @param [options.axiosOptions] The options to pass to axios
 * @param [options.userAgent] Identifies your application. Required for anonymous uploads, otherwise the provider has it
 * @throws {TypeError} If two statements have the same ID, the options contradict each other, or the user agent or the
 * origin is missing
 * @throws {APIError} With the `apiCode` `editconflict` if the item is not at `baseRevisionId`, or if others keep
 * editing it at the same moment
 * @throws {APIError} With the `apiCode` `unresolved-redirect` if someone merged the item into another one, which it
 * now redirects to. Nothing is uploaded, also not with `force`.
 * @throws {NetworkError} If there is no response, for example because a browser blocked the request, or if the server has
 * a problem (HTTP 5xx). Without a response, the edit may have been saved.
 * @throws {IWFError} The base class of all errors that are caused by the server, the connection or the login
 * @throws {Error} If the item fails Wikidata schema validation, or no authentication method is provided
 * @returns `{ status: 'uploaded', item }` with the saved item, or `{ status: 'conflict', conflicts }`
 * @example
 *      const item = await requestItem('Q42', { userAgent: 'my-app/1.0 (me@example.com)' });
 *      item.statements[0].rank = 'preferred';
 *
 *      const result = await upload(item, { summary: 'test update', auth });
 *      if (result.status === 'conflict') {
 *          // Let the user choose for each conflict, and then upload the item again
 *          for (const conflict of result.conflicts) conflict.useTheirs();
 *          await upload(item, { summary: 'test update', auth });
 *      }
 *
 * @example
 *      // Anonymous upload. The origin is only needed in a browser
 *      await upload(item, {
 *          summary: 'anonymous edit',
 *          anonymous: true,
 *          origin: '*',
 *          userAgent: 'my-app/1.0 (me@example.com)'
 *      });
 */
async function upload(item: Item, options: UploadOptions & { force: true }): Promise<UploadedResult>;
async function upload(item: Item, options: UploadOptions): Promise<UploadResult>;
async function upload(item: Item, options: UploadOptions): Promise<UploadResult> {
    validateBaseRevisionId(item, options);
    // Public model fields can be edited after construction, so validate the full item before any request.
    // The copy also keeps edits during the upload out of it.
    const copy = copyItem(item);
    validateStatementIds(copy);

    validateAuthentication(options);

    const server = options.server ?? 'https://www.wikidata.org';

    const userAgent = requireUserAgent(options.auth ? options.auth.getUserAgent() : options.userAgent);
    const { auth } = options;

    // Wikibase refuses a request that has both an origin and the crossorigin parameter, which OAuthAuth adds
    const isOAuth = auth instanceof OAuthAuth;
    if (!isOAuth) requireOrigin(options.origin);

    const session: Session = {
        // Anonymous users all have the same token
        csrfToken: auth ? await callServer('Requesting a CSRF token', () => auth.getCsrfToken(server)) : '+\\',
        axiosInstance: auth ? auth.getAxiosInstance() : axios,
        server,
        userAgent,
        origin: isOAuth ? undefined : options.origin
    };

    if (isExistingItem(copy)) return uploadExistingItem(copy, item, options, session);

    const data = generateUploadData(Item.fromNothing(), copy);
    return { status: 'uploaded', item: await sendEdit(data, undefined, options, session) };
}

export default upload;
