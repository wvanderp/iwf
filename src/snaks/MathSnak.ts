import { MathSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { MathSnak as WikidataMathSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';

const dataType = 'math';

/**
 * Class for the MathSnak.
 *
 * Most used property of this type is P2534 (defining formula).
 *
 * @class
 */
export default class MathSnak extends Snak {
    private _value: string | undefined;

    datatype = dataType;

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *   const snak = new MathSnak(json);
     */
    constructor(snak: WikidataMathSnak) {
        super(snak, MathSnakSchema);

        this._value = snak.datavalue?.value;
    }

    /**
     * The math expression.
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
     * @returns The snak as JSON.
     * @example
     *      const json = mathSnak.toJSON();
     */
    toJSON(): WikidataMathSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: this.value as string,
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
    equals(other: MathSnak): boolean {
        return this.equalsWith(other, () => this.value === other.value);
    }
}
