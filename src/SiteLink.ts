import { SiteLinkSchema } from '@wvanderp/wikibase-datamodel-types/zod';
import properties from 'wikidata-properties';

import { SiteLink as WikidataSiteLink } from './types/wikidata';
import normalizeOutput from './utils/normalizeOutput';
import arrayEqual from './utils/arrayEqual';

/**
 * The class for a sitelink.
 *
 * @class
 */
export default class SiteLink {
    site: string;

    title: string;

    badges: string[];

    /** The known URL and the internalID of the page it belongs to, because the site and title can be edited. */
    private _knownUrl: { page: string; url: string | undefined };

    /**
     * @throws {Error} If the input does not match the Wikidata schema.
     * @param siteLink The siteLink for this class.
     * @example
     *   const siteLink = new SiteLink({
     *       site: 'enwiki',
     *       title: 'Berlin',
     *       badges: ['Q17437796'],
     *       url: 'https://en.wikipedia.org/wiki/Berlin'
     *   });
     */
    constructor(siteLink: WikidataSiteLink) {
        siteLink = SiteLinkSchema.parse(siteLink);
        this.site = siteLink.site;
        this.title = siteLink.title;
        this._knownUrl = { page: this.internalID, url: siteLink.url };
        this.badges = siteLink.badges ?? [];
    }

    /**
     * The URL this site link was created with, or undefined if it is unknown or the site or title has changed since.
     *
     * @returns The known URL.
     */
    get _url(): string | undefined {
        return this._knownUrl.page === this.internalID ? this._knownUrl.url : undefined;
    }

    /**
     * @param url The URL of the page this site link currently links to.
     */
    set _url(url: string | undefined) {
        this._knownUrl = { page: this.internalID, url };
    }

    /**
     * If the private property _url is set, then we know the URL already exists.
     * Otherwise, or when the site or title was edited, we look it up with the wikidata-properties package.
     *
     * @throws {Error} If the URL is not known and the wikidata-properties package does not know the site.
     * @returns The URL of the site link.
     */
    get url(): string {
        if (this._url !== undefined) return this._url;

        if (!(this.site in properties.siteDetails)) {
            throw new Error(`The URL of "${this.title}" on "${this.site}" is unknown`);
        }

        const url = properties.siteDetails[this.site]
            .pageUrl
            .replace('$1', () => this.title);

        return `https:${url}`;
    }

    /**
     * Create a unique ID for the site link.
     *
     * @returns The ID.
     */
    public get internalID(): string {
        return `${this.site}:${this.title}`;
    }

    /**
     * This function checks if SiteLinks are equal.
     * The URL is ignored, because Wikidata derives it from the site and the title.
     *
     * @param other The other SiteLink.
     * @returns True if the SiteLinks are equal.
     * @example
     *     const siteLink1 = new SiteLink({ site: 'enwiki', title: 'foo' });
     *     const siteLink2 = new SiteLink({ site: 'enwiki', title: 'bar' });
     *
     *     siteLink1.equals(siteLink2); // false
     */
    equals(other: SiteLink): boolean {
        return (
            this.site === other.site
            && this.title === other.title
            && arrayEqual(this.badges, other.badges)
        );
    }

    /**
     * @returns The SiteLink in a JSON format.
     * @example
     *      const json = siteLink.toJSON();
     */
    toJSON(): WikidataSiteLink {
        return normalizeOutput({
            site: this.site,
            title: this.title,
            badges: [...this.badges],
            url: this._url
        });
    }

    /**
     * Create a SiteLink from a language and a value.
     *
     * @param site To what wiki is the site link.
     * @param title The title of the page.
     * @param [badges] The badges of the site link, like featured article.
     * @param [url] The URL of the page with domain.
     * @returns The SiteLink object.
     * @example
     *  const siteLink = SiteLink.fromString('enwiki', 'Berlin');
     *
     *  // or
     *
     *  const siteLink = SiteLink.fromString('enwiki', 'Berlin', ['Q17437796']);
     *
     *  // or
     *
     *  const siteLink = SiteLink.fromString(
     *      'enwiki',
     *      'Berlin',
     *      ['Q17437796'],
     *      'https://en.wikipedia.org/wiki/Berlin'
     *  );
     */
    static fromString(site: string, title: string, badges?: string[], url?: string): SiteLink {
        return new SiteLink({
            site,
            title,
            badges,
            url
        });
    }
}
