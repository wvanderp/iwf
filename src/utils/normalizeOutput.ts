/**
 * Removes the keys that are undefined, also in nested objects. The object itself is changed.
 *
 * `JSON.stringify()` leaves these keys out as well, but Wikidata JSON that is read and written again should
 * be the same object, without extra keys.
 *
 * @private
 * @param object The object that will be cleaned.
 * @returns The same object.
 * @example
 *     normalizeOutput({ id: 'Q42', hash: undefined }); // { id: 'Q42' }
 */
export default function normalizeOutput<T extends object>(object: T): T {
    const entries: [string, unknown][] = Object.entries(object);
    for (const [key, value] of entries) {
        if (value === undefined) {
            Reflect.deleteProperty(object, key);
        } else if (typeof value === 'object' && value !== null) {
            normalizeOutput(value);
        }
    }
    return object;
}
