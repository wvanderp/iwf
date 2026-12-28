import { ReferenceSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { Reference as WikidataReference, ReferenceSnaks as wikidataReferenceSnaks, Snaks } from './types/wikidata';
import Snak from './Snak';
import arrayEqual, { arrayEqualWith } from './utils/arrayEqual';
import groupInOrder from './utils/groupInOrder';
import normalizeOutput from './utils/normalizeOutput';
import snakGenerator from './utils/snakGenerator';
import sha256 from './utils/hash';

/**
 * Reduces an array of snaks into an object grouped by PropertyID.
 *
 * @private
 * @param {Record<string, Snaks[]>} accumulator The accumulator object.
 * @param {Snaks} value The Snak.
 * @returns {Record<string, Snaks[]>} An object with groups of snaks by ID.
 */
function groupByPropertyReducer(accumulator: Record<string, Snaks[]>, value: Snaks): Record<string, Snaks[]> {
    if (!(value.property in accumulator)) {
        accumulator[value.property] = [];
    }

    accumulator[value.property].push(value);
    return accumulator;
}

/**
 * A class for References.
 *
 * @class
 */
export default class Reference {
    /** A place to store the internalID so that it does not change if the contents of the object change. */
    private _internalID = '';

    hash: string | undefined;

    snaksOrder: string[] | undefined;

    snaks: Snak[];

    /**
     * @param reference The Reference in JSON format.
     * @throws {Error} If reference fields or nested snaks fail Wikidata schema validation.
     * @example
     *   const reference = new Reference(json);
     */
    constructor(reference: WikidataReference) {
        ReferenceSchema.parse(reference);
        this.hash = reference.hash;
        this.snaksOrder = reference['snaks-order'] && [...reference['snaks-order']];

        this.snaks = Object.values(reference.snaks)
            .flat()
            .map((snak) => snakGenerator(snak));
    }

    /**
     * Creates a unique ID for the Reference.
     *
     * @returns The ID.
     */
    public get internalID(): string {
        if (this._internalID === '') {
            this._internalID = sha256(JSON.stringify(this.toJSON()));
        }

        return this._internalID;
    }

    /**
     * @returns The Reference in a JSON format.
     * @example
     *      const json = reference.toJSON();
     */
    toJSON(): WikidataReference {
        return normalizeOutput({
            hash: this.hash,
            snaks: this.snaks
                .map((snak) => snak.toJSON())
                .reduce<wikidataReferenceSnaks>(
                    (accumulator, value) => groupByPropertyReducer(accumulator, value),
                    {}
                ),
            'snaks-order': this.snaksOrder && [...this.snaksOrder]
        });
    }

    /**
     * Checks if References are equal.
     *
     * @param other The other Reference.
     * @returns True if the References are equal.
     * @example
     *     const reference = Reference.fromSnaks([
     *        new Snak('P123', 'Q42'),
     *        new Snak('P456', 'Q43')
     *    ]);
     *
     *   const reference2 = Reference.fromSnaks([
     *       new Snak('P123', 'Q42')
     *   ]);
     *
     *   reference.equals(reference2); // false
     */
    equals(other: Reference): boolean {
        return arrayEqualWith(
            groupInOrder(this.snaks, (snak) => snak.property),
            groupInOrder(other.snaks, (snak) => snak.property),
            (a: Snak, b: Snak) => a.equals(b)
        )
            && arrayEqual(this.snaksOrder, other.snaksOrder)
            && this.hash === other.hash;
    }

    /**
     * Creates a new Reference from snaks.
     *
     * @static
     * @param snaks The snaks for the Reference.
     * @returns The Reference object.
     * @example
     *    const reference = Reference.fromSnaks([
     *       new Snak('P123', 'Q42'),
     *       new Snak('P456', 'Q43')
     *    ]);
     */
    static fromSnaks(snaks: Snak[]): Reference {
        return new Reference({
            snaks: snaks
                .map((snak) => snak.toJSON())
                .reduce<wikidataReferenceSnaks>(
                    (accumulator, value) => groupByPropertyReducer(accumulator, value),
                    {}
                )
        });
    }
}
