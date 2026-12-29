import { CommonsMediaSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { CommonsMediaSnak as WikidataCommonsMediaSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';
import { PString } from '../types/strings';

const dataType = 'commonsMedia';

/**
 * Class for the CommonsMediaSnak.
 *
 * Most used property of this type is P18 (image).
 *
 * @class
 */
export default class CommonsMediaSnak extends Snak {
    private _fileName: string | null;

    datatype = dataType;

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *    const snak = new CommonsMediaSnak(json);
     */
    constructor(snak: WikidataCommonsMediaSnak) {
        super(snak, CommonsMediaSnakSchema);

        this._fileName = snak.datavalue?.value ?? null;
    }

    /**
     * The file name as used in the Wiki Commons URL.
     *
     * @returns The file name.
     */
    get fileName(): string | null {
        return this._fileName;
    }

    /**
     * @param value The new file name. Setting it makes this a value snak.
     */
    set fileName(value: string | null) {
        this._fileName = value;
        this.markAsValue(value);
    }

    /**
     * Gets the link to the image.
     * Uses the `Special:Redirect` function of Wiki Commons to find the right URL.
     *
     * @returns The link to the image.
     */
    public get imageLink(): string {
        return `https://commons.wikimedia.org/wiki/Special:Redirect/file/${this.fileName}`;
    }

    /**
     * Gets the link to the Wiki Commons page.
     *
     * @returns The link to the Wiki Commons page.
     */
    public get commonsLink(): string {
        return `https://commons.wikimedia.org/wiki/File:${this.fileName}`;
    }

    /**
     * @returns The snak as JSON.
     * @example
     *      const json = CommonsSnak.toJSON();
     */
    toJSON(): WikidataCommonsMediaSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: this.fileName as string,
                type: 'string' as const
            } : undefined,
            datatype: dataType
        });
    }

    /**
     * This function checks if two snaks are equal.
     *
     * @param other The other snak.
     * @returns True if the snaks are equal.
     * @example
     *   if (snak.equals(other)) {
     *     // do something
     *   }
     */
    equals(other: CommonsMediaSnak): boolean {
        return this.equalsWith(other, () => this.fileName === other.fileName);
    }

    /**
     * Creates a snak from a property and a file name.
     *
     * @static
     * @param property The property of the snak in 'P-form'.
     * @param fileName The file name.
     * @returns A snak with the given properties.
     * @example
     *   const snak = CommonsMediaSnak.fromFileName('P18', 'Example.jpg');
     */
    static fromFileName(property: PString, fileName: string): CommonsMediaSnak {
        return new CommonsMediaSnak({
            snaktype: 'value',
            property,
            datatype: dataType,
            datavalue: {
                value: fileName,
                type: 'string'
            }
        });
    }
}
