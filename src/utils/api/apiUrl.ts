/**
 * Gets the address of the MediaWiki Action API of a site.
 *
 * @private
 * @param site The address of the site. Only its origin is used.
 * @returns The address of the API.
 * @throws {TypeError} If the site is not a URL.
 * @example
 *     apiURL('https://www.wikidata.org/wiki/Q42'); // 'https://www.wikidata.org/w/api.php'
 */
export default function apiURL(site: string): string {
    return `${new URL(site).origin}/w/api.php`;
}
