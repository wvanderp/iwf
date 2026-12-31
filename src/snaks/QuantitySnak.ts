import { QuantitySnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { QuantitySnak as WikidataQuantitySnak } from '../types/wikidata';
import Snak from '../Snak';
import { PString, QString } from '../types/strings';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * Writes a number as a plain decimal. JavaScript writes very small and very large numbers with an exponent,
 * such as `1e-7`, which Wikibase does not accept.
 *
 * @private
 * @param number The number.
 * @returns The number without an exponent.
 * @example
 *     toDecimal(1.5e-7); // '0.00000015'
 */
function toDecimal(number: number): string {
    const match = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(String(number));
    if (!match) return String(number);

    const [, sign, integer, fraction = '', exponentString] = match;
    const digits = integer + fraction;
    const exponent = Number(exponentString);
    // JavaScript only uses a positive exponent from 21, which is more than the number of digits it writes
    return exponent < 0
        ? `${sign}0.${'0'.repeat(-exponent - 1)}${digits}`
        : `${sign}${digits.padEnd(exponent + 1, '0')}`;
}

/**
 * Adds the plus sign that Wikidata writes in front of positive numbers.
 *
 * @private
 * @param amount The number as a string.
 * @throws {Error} If there is no number.
 * @returns The number with a sign.
 * @example
 *     addSign('5'); // '+5'
 */
function addSign(amount: string | undefined): string {
    if (!amount) throw new Error('amount is undefined');
    return amount.startsWith('+') || amount.startsWith('-') ? amount : `+${amount}`;
}

const dataType = 'quantity';

/**
 * Class for the QuantitySnak.
 *
 * Most used property of this type is P1215 (apparent magnitude).
 *
 * @class
 */
export default class QuantitySnak extends Snak {
    private _amount: string | undefined = undefined;

    private _upperBound: string | undefined = undefined;

    private _lowerBound: string | undefined = undefined;

    private _unit: string;

    datatype = dataType;

    /**
     * @param snak The snak for this class in JSON format.
     * @throws {Error} If the upperBound is smaller than the amount or the lowerBound is bigger than the amount.
     * @example
     *     const snak = new QuantitySnak(json);
     */
    constructor(snak: WikidataQuantitySnak) {
        super(snak, QuantitySnakSchema);

        if (
            snak.datavalue?.value.lowerBound
            && Number.parseInt(snak.datavalue?.value.lowerBound, 10) > Number.parseInt(snak.datavalue?.value.amount, 10)
        ) {
            throw new Error('lowerBound is bigger than amount');
        }

        if (
            snak.datavalue?.value.upperBound
            && Number.parseInt(snak.datavalue?.value.upperBound, 10) < Number.parseInt(snak.datavalue?.value.amount, 10)
        ) {
            throw new Error('upperBound is smaller than amount');
        }

        const amount = snak.datavalue?.value.amount;
        const upperBound = snak.datavalue?.value.upperBound;
        const lowerBound = snak.datavalue?.value.lowerBound;

        this._amount = amount ? addSign(amount) : undefined;
        this._upperBound = upperBound ? addSign(upperBound) : undefined;
        this._lowerBound = lowerBound ? addSign(lowerBound) : undefined;

        // novalue and somevalue snaks have no datavalue, so they have no unit either
        if (snak.snaktype !== 'value' && snak.datavalue === undefined) {
            this._unit = '1';
            return;
        }

        if (!snak.datavalue?.value.unit) {
            throw new Error('unit is not defined');
        }

        this._unit = snak.datavalue.value.unit;
    }

    /**
     * The unit as the URI of an item, such as `http://www.wikidata.org/entity/Q11573`, or '1' when the quantity has no unit.
     * Snaks without a value (novalue/somevalue) default to '1'.
     *
     * @returns The unit.
     */
    get unit(): string {
        return this._unit;
    }

    /**
     * @param value The new unit. Setting it makes this a value snak.
     */
    set unit(value: string) {
        this._unit = value;
        this.markAsValue(value);
    }

    /**
     * @returns The amount of the quantity.
     */
    get amount(): number | undefined {
        return this._amount ? Number(this._amount) : undefined;
    }

    /**
     * @param number The number that the amount will be set to.
     */
    set amount(number: number | undefined) {
        if (number === undefined) {
            this._amount = undefined;
            return;
        }

        this._amount = addSign(toDecimal(number));
        this.markAsValue(number);
    }

    /**
     * @returns The upperBound of the quantity.
     */
    get upperBound(): number | undefined {
        return this._upperBound ? Number(this._upperBound) : undefined;
    }

    /**
     * @param number The number that the upperBound will be set to.
     */
    set upperBound(number: number | undefined) {
        if (number === undefined) {
            this._upperBound = undefined;
            return;
        }

        this._upperBound = addSign(toDecimal(number));
        this.markAsValue(number);
    }

    /**
     * @returns The lowerBound of the quantity.
     */
    get lowerBound(): number | undefined {
        return this._lowerBound ? Number(this._lowerBound) : undefined;
    }

    /**
     * @param number The number that the lowerBound will be set to.
     */
    set lowerBound(number: number | undefined) {
        if (number === undefined) {
            this._lowerBound = undefined;
            return;
        }

        this._lowerBound = addSign(toDecimal(number));
        this.markAsValue(number);
    }

    /**
     * Returns the snak as JSON.
     *
     * @returns The snak as JSON.
     * @example
     *      const json = quantitySnak.toJSON();
     */
    toJSON(): WikidataQuantitySnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: {
                    amount: addSign(this._amount),
                    unit: this.unit,
                    upperBound: this._upperBound ? addSign(this._upperBound) : undefined,
                    lowerBound: this._lowerBound ? addSign(this._lowerBound) : undefined,
                },
                type: 'quantity' as const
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
    equals(other: QuantitySnak): boolean {
        return this.equalsWith(other, () => this._amount === other._amount
            && this._upperBound === other._upperBound
            && this._lowerBound === other._lowerBound
            && this.unit === other.unit);
    }

    /**
     * Create a snak from some basic data.
     *
     * @static
     * @param property The property of the snak in 'P-form'.
     * @param quantity Amount of the quantity.
     * @param [lowerBound] LowerBound of the quantity.
     * @param [upperBound] UpperBound of the quantity.
     * @param [unit] The item that is the unit of the quantity. Without it, the quantity has no unit.
     * @param [conceptBaseUri] The start of the item URIs on the Wikibase that has the unit (defaults to Wikidata).
     * It can differ from the address of the site: Wikidata uses `http` here, not `https`. A site returns its own
     * as `wikibase-conceptbaseuri` from `/w/api.php?action=query&meta=siteinfo&format=json`.
     * @returns A snak with the given properties.
     * @throws {TypeError} If the conceptBaseUri does not start with `http://` or `https://`, or does not end with
     * `/` or `#`.
     * @throws {Error} If the upperBound is smaller than the quantity or the lowerBound is bigger than the quantity.
     * @example
     *     const snak = QuantitySnak.fromNumbers('P1215', 1);
     * @example
     *     // A unit on another Wikibase
     *     const snak = QuantitySnak.fromNumbers('P1', 5, null, null, 'Q2', 'https://wikibase.example/entity/');
     */
    static fromNumbers(
        property: PString,
        quantity: number,
        lowerBound?: number | null,
        upperBound?: number | null,
        unit?: QString,
        conceptBaseUri = 'http://www.wikidata.org/entity/'
    ): QuantitySnak {
        if (!/^https?:\/\/.+[#/]$/.test(conceptBaseUri)) {
            throw new TypeError(
                'conceptBaseUri must be a URL that ends with / or #, such as http://www.wikidata.org/entity/, '
                + `but it is '${conceptBaseUri}'`
            );
        }

        return new QuantitySnak({
            snaktype: 'value',
            property,
            datavalue: {
                value: {
                    amount: toDecimal(quantity),
                    unit: unit ? `${conceptBaseUri}${unit}` : '1',
                    upperBound: upperBound == null ? undefined : toDecimal(upperBound),
                    lowerBound: lowerBound == null ? undefined : toDecimal(lowerBound)
                },
                type: 'quantity'
            },
            datatype: 'quantity'
        });
    }
}
