/**
 * Checks if the code runs in a browser.
 *
 * @private
 * @returns True in a browser, false on a server.
 * @example
 *     if (isBrowser()) checkOrigin();
 */
export default function isBrowser(): boolean {
    return Reflect.get(globalThis, 'window') !== undefined;
}
