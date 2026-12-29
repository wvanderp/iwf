import { GlobeCoordinateSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { GlobeCoordinateSnak as WikidataGlobeCoordinateSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';

const dataType = 'globe-coordinate';

/**
 * Class for the GlobeCoordinateSnak.
 *
 * Most used property of this type is P625 (coordinate location).
 *
 * @class
 */
export default class GlobeCoordinateSnak extends Snak {
    private _latitude: number | undefined;

    private _longitude: number | undefined;

    /** The altitude of the Coordinate */
    altitude: null | undefined;

    private _precision: number | undefined;

    private _globe: string | undefined;

    datatype = dataType;

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *   const snak = new GlobeCoordinateSnak(json);
     */
    constructor(snak: WikidataGlobeCoordinateSnak) {
        super(snak, GlobeCoordinateSnakSchema);

        this._latitude = snak.datavalue?.value.latitude;
        this._longitude = snak.datavalue?.value.longitude;
        this.altitude = snak.datavalue?.value.altitude;
        this._precision = snak.datavalue?.value.precision;
        this._globe = snak.datavalue?.value.globe;
    }

    /**
     * The latitude of the coordinate.
     *
     * @returns The latitude.
     */
    get latitude(): number | undefined {
        return this._latitude;
    }

    /**
     * @param value The new latitude. Setting it makes this a value snak.
     */
    set latitude(value: number | undefined) {
        this._latitude = value;
        this.markAsValue(value);
    }

    /**
     * The longitude of the coordinate.
     *
     * @returns The longitude.
     */
    get longitude(): number | undefined {
        return this._longitude;
    }

    /**
     * @param value The new longitude. Setting it makes this a value snak.
     */
    set longitude(value: number | undefined) {
        this._longitude = value;
        this.markAsValue(value);
    }

    /**
     * The precision of the coordinate, in degrees.
     *
     * @returns The precision.
     */
    get precision(): number | undefined {
        return this._precision;
    }

    /**
     * @param value The new precision. Setting it makes this a value snak.
     */
    set precision(value: number | undefined) {
        this._precision = value;
        this.markAsValue(value);
    }

    /**
     * The URI of the globe that the coordinate is on, such as `http://www.wikidata.org/entity/Q2` for Earth.
     *
     * @returns The globe.
     */
    get globe(): string | undefined {
        return this._globe;
    }

    /**
     * @param value The new globe. Setting it makes this a value snak.
     */
    set globe(value: string | undefined) {
        this._globe = value;
        this.markAsValue(value);
    }

    /**
     * @returns The snak as JSON.
     * @example
     *      const json = globeCoordinateSnak.toJSON();
     */
    toJSON(): WikidataGlobeCoordinateSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: {
                    latitude: this.latitude as number,
                    longitude: this.longitude as number,
                    altitude: this.altitude as null,
                    precision: this.precision as number,
                    globe: this.globe as string
                },
                type: 'globecoordinate' as const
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
    equals(other: GlobeCoordinateSnak): boolean {
        return this.equalsWith(other, () => this.latitude === other.latitude
            && this.longitude === other.longitude
            && this.altitude === other.altitude
            && this.precision === other.precision
            && this.globe === other.globe);
    }
}
