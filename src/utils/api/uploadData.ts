import type Item from '../../Item';
import type { QString } from '../../types/strings';
import type { AliasesPlus, LabelsPlus, StatementMapPlus, UploadFormat } from '../../types/uploadFormat';
import { arrayEqualWith } from '../arrayEqual';
import type { DescriptionChange } from '../diff/descriptionDiff';
import type { LabelChange } from '../diff/labelDiff';
import type { SiteLinkChange } from '../diff/siteLinkDiff';
import type { StatementChange } from '../diff/statementsDiff';
import isStatementChange from '../guards/Changes';

/**
 * Checks if an item exists on the server.
 *
 * @private
 * @param item The item.
 * @returns True if the item has an ID.
 * @example
 *     if (isExistingItem(item)) await requestItem(item.id);
 */
export function isExistingItem(item: Item): item is Item & { id: QString } {
    return item.id !== undefined;
}

/**
 * Wikibase updates statements by ID and creates one for each entry without an ID.
 * Keep edits to existing statements first, followed by additions and then removal markers.
 * A move to another property is an addition without the old ID and a removal under the old property.
 *
 * @private
 * @param changes The statement changes from the latest revision to the merged item.
 * @returns Only the affected statements, grouped by property.
 * @example
 *     const claims = changedStatements(diffs.filter(isStatementChange));
 */
function changedStatements(changes: StatementChange[]): StatementMapPlus {
    const claims: StatementMapPlus = {};
    const ordered = (['update', 'add', 'remove'] as const)
        .flatMap((action) => changes.filter((change) => change.action === action));

    for (const change of ordered) {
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
 * @private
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
 * @private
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
export default function generateUploadData(latest: Item, item: Item): UploadFormat {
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
