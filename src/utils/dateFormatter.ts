/**
 * Adds a zero to the front of a number of one digit.
 *
 * @private
 * @param part A part of the date.
 * @returns The number with at least two digits.
 * @example
 *     pad(5); // '05'
 */
function pad(part: number): string {
    return String(part).padStart(2, '0');
}

/**
 * Formats a given date as a date that is compatible with Wikidata.
 * Every part is in UTC, so the result does not depend on the timezone of the computer.
 *
 * @private
 * @param date The date that will be formatted.
 * @returns The formatted date.
 * @example
 *     dateFormatter(new Date(0)); // '1970-01-01T00:00:00Z'
 */
export default function dateFormatter(date: Date): string {
    const day = [date.getUTCFullYear(), pad(date.getUTCMonth() + 1), pad(date.getUTCDate())].join('-');
    const time = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()].map((part) => pad(part)).join(':');
    return `${day}T${time}Z`;
}
