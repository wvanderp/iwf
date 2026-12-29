import isBrowser from '../isBrowser';

/**
 * Checks that an upload from a browser has an origin, because the server needs it to allow the request (CORS).
 *
 * @private
 * @param origin The origin for the API calls.
 * @throws {TypeError} If it is missing in a browser.
 * @example
 *     requireOrigin(options.origin);
 */
export default function requireOrigin(origin: string | undefined): void {
    if (!origin && isBrowser()) {
        throw new TypeError(
            'Provide an origin to upload from a browser: "*" for an anonymous upload, or the address of your web app, '
            + 'such as "https://my-app.example.com".'
        );
    }
}
