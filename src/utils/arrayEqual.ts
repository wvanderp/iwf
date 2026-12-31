/**
 * Compares two arrays with a function, element by element and in order.
 *
 * @private
 * @param a Array a.
 * @param b Array b.
 * @param compareFunction Compares two elements at the same position.
 * @returns True if the arrays are equal. Two undefined arrays are equal as well.
 * @example
 *     arrayEqualWith(item.labels, other.labels, (a, b) => a.equals(b));
 */
export function arrayEqualWith<T>(
    a: T[] | undefined,
    b: T[] | undefined,
    compareFunction: (aElement: T, bElement: T) => boolean
): boolean {
    if (a === b) return true;
    if (a == null || b == null) return false;
    return a.length === b.length && a.every((element, index) => compareFunction(element, b[index]));
}

/**
 * Compares two arrays, element by element and in order. Elements are equal if they are the same value or object.
 *
 * @private
 * @param a Array a.
 * @param b Array b.
 * @returns True if the arrays are equal. Two undefined arrays are equal as well.
 * @example
 *     arrayEqual(['Q1'], ['Q1']); // true
 */
export default function arrayEqual<T>(a: T[] | undefined, b: T[] | undefined): boolean {
    return arrayEqualWith(a, b, (aElement, bElement) => aElement === bElement);
}
