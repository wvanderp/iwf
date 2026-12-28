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

    _url: string | undefined;

    /** The internalID of the page that _url belongs to, because the site and title can be edited. */
    private _urlPage: string;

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
        this._url = siteLink.url;
        this._urlPage = this.internalID;
        this.badges = siteLink.badges ?? [];
    }

    /**
     * If the private property _url is set, then we know the URL already exists.
     * Otherwise, or when the site or title was edited, we look it up with the wikidata-properties package.
     *
     * @returns The URL of the site link.
     */
    get url(): string {
        const knownUrl = this.getKnownUrl();
        if (knownUrl !== undefined) return knownUrl;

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
            url: this.getKnownUrl()
        });
    }

    /**
     * Gets the URL this site link was created with, unless it now links to another page.
     *
     * @returns The URL, or undefined if it is unknown.
     * @example
     *     const url = this.getKnownUrl();
     */
    private getKnownUrl(): string | undefined {
        return this._urlPage === this.internalID ? this._url : undefined;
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
