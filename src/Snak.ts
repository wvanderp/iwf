import type { z } from 'zod';
import { SnakSchema, SnaksSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { Snaks as WikidataSnaks, SnakType as WikidataSnakType } from './types/wikidata';
import { PString } from './types/strings';
import { isPString } from './utils/guards/strings';
import sha256 from './utils/hash';

/**
 * @abstract
 * @class
 * Represents a Snak in the Wikidata model.
 */
export default abstract class Snak {
    /** A place to store the internalID so that it does not change if the contents of the object change. */
    private _internalID = '';

    /**
     * Whether the snak has a value, an unknown value ("somevalue") or no value ("novalue").
     * Setting any part of the value changes it to "value".
     */
    snaktype: WikidataSnakType;

    property: PString;

    hash: string | undefined;

    abstract datatype: string;

    /**
     * Creates an instance of Snak.
     *
     * @param snak - The snak in a JSON format.
     * @param schema The upstream schema for the concrete snak class; defaults to the supported snak union for custom subclasses.
     * @throws {Error} If the input fails schema validation, or a value snak has no datavalue.
     * @example
     * const snak = new Snak(json);
     */
    constructor(snak: WikidataSnaks, schema: z.ZodType<WikidataSnaks> = SnaksSchema) {
        const result = schema.safeParse(snak);
        if (!result.success) {
            const { property, datatype } = SnakSchema.parse(snak);
            const details = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
            throw new Error(`Invalid datavalue.type or value for ${property} (datatype "${datatype}"): ${details}`);
        }
        // Upstream schemas allow an omitted datavalue for all snak types.
        // This library requires it when the snak declares an actual value.
        if (snak.snaktype === 'value' && snak.datavalue === undefined) {
            throw new Error(`Missing datavalue.type and value for ${snak.property}.`);
        }

        this.snaktype = snak.snaktype;

        if (isPString(snak.property)) {
            this.property = snak.property;
        } else {
            throw new Error('Property is not a PString');
        }

        this.hash = snak.hash;
    }

    /**
     * Checks if the snak has a value.
     *
     * @returns True if the snak has a value.
     */
    public get hasValue(): boolean {
        return this.snaktype === 'value';
    }

    /**
     * Makes this a value snak when a part of its value is set. Every setter of a value goes through this method,
     * because `toJSON()` leaves the value out of any other snak, so the edit would be lost without an error.
     *
     * One part is enough, even if the value needs more of them. An upload rejects a value that is not complete.
     * Clearing a part does not turn the snak into "no value", because that is a statement of fact.
     *
     * @param part The part of the value that is set.
     * @example
     *     this.markAsValue(value);
     */
    protected markAsValue(part: string | number | null | undefined): void {
        if (part !== undefined && part !== null) this.snaktype = 'value';
    }

    /**
     * Creates a unique ID for the Snak.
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
     * Converts the Snak to a JSON object.
     *
     * @returns {WikidataSnaks} The JSON representation of the Snak.
     */
    abstract toJSON(): WikidataSnaks;

    /**
     * Checks if this Snak is equal to another Snak.
     *
     * @param {Snak} other - The other Snak to compare with.
     * @returns {boolean} True if the Snaks are equal.
     */
    abstract equals(other: Snak): boolean;

    /**
     * Compares everything that all snaks have in common, and the values only when there are any.
     * Every `equals()` goes through this method, so that no datatype can forget the snaktype:
     * "unknown value" (somevalue) and "no value" (novalue) are different statements of fact.
     *
     * @param other The other snak to compare with.
     * @param valuesEqual Compares the datatype-specific values. Only called when both snaks have a value.
     * @returns True if the snaks are equal.
     * @example
     *     return this.equalsWith(other, () => this.value === other.value);
     */
    protected equalsWith(other: Snak, valuesEqual: () => boolean): boolean {
        return this.snaktype === other.snaktype
            && this.property === other.property
            && this.datatype === other.datatype
            && (!this.hasValue || valuesEqual());
    }
}
