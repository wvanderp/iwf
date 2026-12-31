import axios from 'axios';
import type { z } from 'zod';
import { WikidataResponseSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import Item from '../../Item';
import { isQString } from '../guards/strings';
import { rememberOriginal } from '../merge/history';
import requireUserAgent from '../requireUserAgent';
import { APIError } from '../../auth/errors';

import callServer from './callServer';

/**
 * @private
 * @param {string} qid The ID of the entity.
 * @param {string} server The server to use.
 * @returns {string} The URL with QID.
 * @example
 *     const url = baseURL('Q42');
 */
export function baseURL(qid: string, server = 'https://www.wikidata.org'): string {
    const url = new URL(server);
    return `${url.origin}/wiki/Special:EntityData/${qid}.json`;
}

/** Settings for a request. */
export interface RequestConfig {
    /** Identifies your application to the server, such as `my-app/1.0 (me@example.com)`. */
    userAgent: string;
    /** The Wikibase site to request from (defaults to Wikidata). */
    server?: string;
}

/**
 * Finds the part of the data that an issue is about.
 *
 * The data can be one of several types, such as every datatype of a snak. Only the closest type is of interest.
 *
 * @private
 * @param issue The issue that the schema found.
 * @returns The path to the part.
 * @example
 *     findPath(issue); // ['entities', 'Q42', 'claims', 'P1', 0, 'mainsnak', 'datatype']
 */
function findPath(issue: z.core.$ZodIssue): PropertyKey[] {
    if (issue.code !== 'invalid_union') return issue.path;
    const fewest = Math.min(...issue.errors.map((issues) => issues.length));
    const closest = issue.errors.filter((issues) => issues.length === fewest).slice(0, 1);
    return [...issue.path, ...closest.flatMap((issues) => findPath(issues[0]))];
}

/**
 * Reads the item from a response.
 *
 * @private
 * @param qid The ID of the item.
 * @param data The response.
 * @throws {APIError} If the response does not have the item, or has data that iwf does not support.
 * @returns The item.
 * @example
 *     const item = readItem('Q42', response.data);
 */
function readItem(qid: string, data: unknown): Item {
    const { success, data: response, error } = WikidataResponseSchema.safeParse(data);
    if (!success) {
        const parts = error.issues.map((issue) => findPath(issue).join('.') || 'the whole response').join(', ');
        throw new APIError(`The server returned data for ${qid} that iwf does not support, at ${parts}`);
    }

    // The server returns one entity. For a redirect, that is the target under its own ID.
    const [entity] = Object.values(response.entities);
    if (!entity) throw new APIError(`No entity data returned for ${qid}`);
    if (entity.type !== 'item') throw new APIError(`Expected ${qid} to be an item, but received ${entity.type}`);

    try {
        return new Item(entity);
    } catch (error_) {
        throw new APIError(`The server returned data for ${qid} that iwf does not support: ${String(error_)}`);
    }
}

/**
 * Requests an item from Wikidata or another Wikibase site.
 *
 * An item that was merged into another one redirects to it. You then get that other item, so its `id` differs
 * from the `qid` that you asked for.
 *
 * @param qid The ID of the item.
 * @param config Settings for the request.
 * @param config.userAgent Identifies your application to the server.
 * @param [config.server] The Wikibase site to request from (defaults to Wikidata).
 * @throws {TypeError} If the user agent is missing or the server is not a URL.
 * @throws {Error} If the QID is invalid.
 * @throws {NetworkError} If there is no response, or the server has a problem (HTTP 5xx).
 * @throws {RateLimitedError} If you send too many requests. `retryAfter` has the seconds to wait, if the server says so.
 * @throws {APIError} If the item does not exist, or contains data that iwf does not support.
 * @throws {IWFError} The base class of all errors above that are caused by the server or the connection.
 * @returns The promise of a Wikidata Item. It remembers how it was fetched, so that `upload()` can merge it
 * with the edits of others. Use `item.toSaved()` to store it without losing that.
 * @example
 *     const item = await requestItem('Q42', { userAgent: 'my-app/1.0 (me@example.com)' });
 */
export default async function requestItem(qid: string, config: RequestConfig): Promise<Item> {
    if (!qid) throw new Error('No QID provided');
    const normalizedQid = qid.toUpperCase();
    if (!isQString(normalizedQid)) throw new Error('QID is not a string');

    // JavaScript callers can leave out the whole config
    const { userAgent, server }: Partial<RequestConfig> = { ...config };
    const headers = { 'User-Agent': requireUserAgent(userAgent) };
    const url = baseURL(normalizedQid, server);

    const { data } = await callServer(
        `Requesting ${normalizedQid}`, () => axios.get<unknown>(url, { headers })
    );
    return rememberOriginal(readItem(normalizedQid, data));
}
