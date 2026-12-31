/**
 * Groups values in an object, the way Wikidata stores values per language or property.
 *
 * @private
 * @param values The values to group.
 * @param getKey Returns the key of the group a value belongs to.
 * @returns The groups by key. Values keep their order within a group.
 * @example
 *     groupBy(['a1', 'b1', 'a2'], (value) => value[0]); // { a: ['a1', 'a2'], b: ['b1'] }
 */
export default function groupBy<T>(values: T[], getKey: (value: T) => string): Record<string, T[]> {
    const groups: Record<string, T[]> = {};
    // eslint-disable-next-line unicorn/prefer-group-by -- Not every supported browser has Object.groupBy() yet
    for (const value of values) {
        const key = getKey(value);
        groups[key] ??= [];
        groups[key].push(value);
    }
    return groups;
}
