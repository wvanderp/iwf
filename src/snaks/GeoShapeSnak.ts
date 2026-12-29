import { GeoShapeSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { GeoShapeSnak as WikidataGeoShapeSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';

const dataType = 'geo-shape';

/**
 * Class for the GeoShapeSnak.
 *
 * Most used property of this type is P3896 (geoshape).
 *
 * @class
 */
export default class GeoShapeSnak extends Snak {
    private _fileName: string | null;

    datatype = dataType;

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *   const snak = new GeoShapeSnak(json);
     */
    constructor(snak: WikidataGeoShapeSnak) {
        super(snak, GeoShapeSnakSchema);

        this._fileName = snak.datavalue?.value ?? null;
    }

    /**
     * The Wikimedia Commons file name.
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
     * Gets the link to the Wikimedia Commons page.
     *
     * @returns The link to the Wikimedia Commons page.
     */
    public get commonsLink(): string {
        return `https://commons.wikimedia.org/wiki/${this.fileName}`;
    }

    /**
     * Converts the snak to JSON format.
     *
     * @returns The snak as JSON.
     * @example
     *      const json = geoShapeSnak.toJSON();
     */
    toJSON(): WikidataGeoShapeSnak {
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
     * Checks if two snaks are equal.
     *
     * @param other The other snak.
     * @returns True if the snaks are equal.
     * @example
     *    if (snak.equals(other)) {
     *     // do something
     *   }
     */
    equals(other: GeoShapeSnak): boolean {
        return this.equalsWith(other, () => this.fileName === other.fileName);
    }
}
