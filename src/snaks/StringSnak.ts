import { StringSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { StringSnak as WikidataStringSnak } from '../types/wikidata';
import Snak from '../Snak';
import { PString } from '../types/strings';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * Class for the StringSnak.
 *
 * Most used property of this type P1545 (series ordinal).
 *
 * @class
 */
export default class StringSnak extends Snak {
    private _value: string | undefined;

    datatype = 'string';

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *      const snak = new StringSnak(json);
     */
    constructor(snak: WikidataStringSnak) {
        super(snak, StringSnakSchema);

        this._value = snak.datavalue?.value;
    }

    /**
     * The text.
     *
     * @returns The value.
     */
    get value(): string | undefined {
        return this._value;
    }

    /**
     * @param value The new value. Setting it makes this a value snak.
     */
    set value(value: string | undefined) {
        this._value = value;
        this.markAsValue(value);
    }

    /**
     *
     * @returns The snak as JSON.
     * @example
     *      const json = stringSnak.toJson();
     */
    toJSON(): WikidataStringSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: this.value,
                type: 'string'
            } : undefined,
            datatype: this.datatype
        }) as WikidataStringSnak;
    }

    /**
     * This function checks if two snaks are equal.
     *
     * @param other The other snak.
     * @returns True if the snaks are equal.
     * @example
     *    if (stringSnak.equals(other)) {
     *      // do something
     *    }
     */
    equals(other: StringSnak): boolean {
        return this.equalsWith(other, () => this.value === other.value);
    }

    /**
     * @static
     * @param property The property of the snak in 'P-form'.
     * @param string The string.
     * @returns A snak with the given properties.
     * @example
     *   if (snak.equals(other)) {
     *     // do something
     *   }
     */
    static fromString(property: PString, string: string): StringSnak {
        return new StringSnak({
            snaktype: 'value',
            property,
            datatype: 'string',
            datavalue: {
                value: string,
                type: 'string'
            }
        });
    }
}
