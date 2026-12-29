import { MusicalNotationSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { MusicalNotationSnak as WikidataMusicalNotationSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';

const dataType = 'musical-notation';

/**
 * Class for the MusicalNotationSnak.
 *
 * Most used property of this type is P6883 (LilyPond notation).
 *
 * @class
 */
export default class MusicalNotationSnak extends Snak {
    private _value: string | undefined;

    datatype = dataType;

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *  const snak = new MusicalNotationSnak(json);
     */
    constructor(snak: WikidataMusicalNotationSnak) {
        super(snak, MusicalNotationSnakSchema);

        this._value = snak.datavalue?.value;
    }

    /**
     * The musical notation.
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
     *      const json = musicalNotationSnak.toJSON();
     */
    toJSON(): WikidataMusicalNotationSnak {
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
     *    if (snak.equals(other)) {
     *     // do something
     *   }
     */
    equals(other: MusicalNotationSnak): boolean {
        return this.equalsWith(other, () => this.value === other.value);
    }
}
