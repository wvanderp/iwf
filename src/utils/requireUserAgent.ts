/**
 * Checks that the application identifies itself, because Wikimedia asks that of every client.
 *
 * @private
 * @param userAgent The user agent of the application. JavaScript callers can leave it out.
 * @throws {TypeError} If it is missing or empty.
 * @returns The user agent.
 * @example
 *     const userAgent = requireUserAgent(config.userAgent);
 */
export default function requireUserAgent(userAgent: string | undefined): string {
    if (typeof userAgent !== 'string' || userAgent.trim() === '') {
        throw new TypeError(
            'Provide a userAgent that identifies your application, such as "my-app/1.0 (me@example.com)".'
        );
    }
    return userAgent;
}
