import type Statement from '../../Statement';
import type SiteLink from '../../SiteLink';
import type Snak from '../../Snak';

/**
 * Sorts snaks by property, in the order that Wikidata shows them.
 *
 * @private
 * @param snaks The snaks.
 * @param order The properties in order. Properties that are not in it come last, as they first appear.
 * @returns The sorted snaks.
 * @example
 *     const qualifiers = sortSnaks(statement.qualifiers, statement.qualifiersOrder);
 */
function sortSnaks(snaks: Snak[], order: string[] = []): Snak[] {
    const properties = [...new Set([...order, ...snaks.map((snak) => snak.property)])];
    return properties.flatMap((property) => snaks.filter((snak) => snak.property === property));
}

/**
 * Makes a string of a value, that is equal for values with the same content.
 * It ignores the order of keys, and leaves out hashes and empty values, because Wikidata generates those.
 *
 * @private
 * @param value The value.
 * @returns The string.
 * @example
 *     toComparable({ b: 1, a: 2, hash: 'x' }); // '{"a":2,"b":1}'
 */
export function toComparable(value: unknown): string {
    return JSON.stringify(value, (key, nested: unknown) => {
        if (key === 'hash') return;
        if (typeof nested !== 'object' || nested === null || Array.isArray(nested)) return nested;

        const entries = Object.entries(nested).filter(([, entry]) => entry !== null);
        entries.sort(([a], [b]) => (a < b ? -1 : 1));
        const sorted: Record<string, unknown> = {};
        for (const [name, entry] of entries) sorted[name] = entry;
        return sorted;
    });
}

/**
 * Describes the content of a statement, without its ID.
 *
 * @private
 * @param statement The statement.
 * @returns A string that is equal for statements with the same content.
 * @example
 *     const isEqual = getStatementContent(a) === getStatementContent(b);
 */
export function getStatementContent(statement: Statement): string {
    return toComparable({
        mainsnak: statement.mainsnak,
        rank: statement.rank,
        qualifiers: sortSnaks(statement.qualifiers, statement.qualifiersOrder),
        references: statement.references.map((reference) => sortSnaks(reference.snaks, reference.snaksOrder))
    });
}

/**
 * Describes the content of a sitelink, without the URL that Wikidata derives from it.
 *
 * @private
 * @param siteLink The sitelink.
 * @returns A string that is equal for sitelinks with the same content.
 * @example
 *     const isEqual = getSiteLinkContent(a) === getSiteLinkContent(b);
 */
export function getSiteLinkContent({ site, title, badges }: SiteLink): string {
    return toComparable({ site, title, badges });
}
