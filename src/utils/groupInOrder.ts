/**
 * Places values with the same key next to each other.
 * Groups keep the order in which their key first appears, and values keep their order within a group.
 *
 * This is the order values end up in after a round trip through the Wikidata JSON format,
 * which stores them per language or property. Comparing in this order avoids reporting
 * a difference that the format cannot represent.
 *
 * @private
 * @param values The values to group.
 * @param getKey Returns the key of the group a value belongs to.
 * @returns A new array with the grouped values.
 * @example
 *     groupInOrder(['a1', 'b1', 'a2'], (value) => value[0]); // ['a1', 'a2', 'b1']
 */
export default function groupInOrder<T>(values: T[], getKey: (value: T) => string): T[] {
    const groups = new Map<string, T[]>();

    for (const value of values) {
        const key = getKey(value);
        const group = groups.get(key);
        if (group) {
            group.push(value);
        } else {
            groups.set(key, [value]);
        }
    }

    const grouped: T[] = [];
    for (const group of groups.values()) grouped.push(...group);
    return grouped;
}
