import { URLSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { URLSnak as WikidataURLSnak } from '../types/wikidata';
import Snak from '../Snak';
import { PString } from '../types/strings';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * Class for the URLSnak.
 *
 * Most used property of this type is P854 (reference URL).
 *
 * @class
 */
export default class URLSnak extends Snak {
    private _url: string | undefined;

    datatype = 'url';

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *     const snak = new URLSnak(json);
     */
    constructor(snak: WikidataURLSnak) {
        super(snak, URLSnakSchema);

        this._url = snak.datavalue?.value;
    }

    /**
     * The URL.
     *
     * @returns The url.
     */
    get url(): string | undefined {
        return this._url;
    }

    /**
     * @param value The new url. Setting it makes this a value snak.
     */
    set url(value: string | undefined) {
        this._url = value;
        this.markAsValue(value);
    }

    /**
     * The value will be URL encoded.
     *
     * @alias url
     * @returns The value of the snak.
     */
    get value(): string | undefined {
        if (!this.url) return undefined;
        return encodeURI(this.url);
    }

    /**
     * @alias url
     * @param value The value of the snak.
     */
    set value(value: string | undefined) {
        this.url = value;
    }

    /**
     *
     * @returns The snak as JSON.
     * @example
     *      const json = urlSnak.toJSON();
     */
    toJSON(): WikidataURLSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: this.url,
                type: 'string'
            } : undefined,
            datatype: this.datatype
        }) as WikidataURLSnak;
    }

    /**
     * This function checks if two snaks are equal.
     *
     * @param other The other snak.
     * @returns True if the snaks are equal.
     * @example
     *   if (urlSnak.equals(other)) {
     *     // do something
     *   }
     */
    equals(other: URLSnak): boolean {
        return this.equalsWith(other, () => this.url === other.url);
    }

    /**
     * @static
     * @param property The property of the snak in 'P-form'.
     * @param url The URL.
     * @returns A snak with the given properties.
     * @example
     *    const snak = URLSnak.fromURL('P854', 'https://example.com');
     */
    static fromURL(property: PString, url: string): URLSnak {
        return new URLSnak({
            snaktype: 'value',
            property,
            datatype: 'url',
            datavalue: {
                value: url,
                type: 'string'
            }
        });
    }
}
