import { TabularDataSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { TabularDataSnak as WikidataTabularDataSnak } from '../types/wikidata';
import Snak from '../Snak';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * Class for the TabularDataSnak.
 *
 * Most used property of this type is P4150 (weather history).
 *
 * @class
 */
export default class TabularDataSnak extends Snak {
    private _value: string | undefined;

    datatype = 'tabular-data';

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *      const snak = new TabularDataSnak(json);
     */
    constructor(snak: WikidataTabularDataSnak) {
        super(snak, TabularDataSnakSchema);

        this._value = snak.datavalue?.value;
    }

    /**
     * The Wikimedia Commons page name of the table.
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
     * Gets the link to the Wiki Commons page.
     *
     * @returns The link to the Wiki Commons page.
     */
    public get commonsLink(): string {
        return `https://commons.wikimedia.org/wiki/${this.value}`;
    }

    /**
     *
     * @returns The snak as JSON.
     * @example
     *      const json = tabularSnak.toJSON();
     */
    toJSON(): WikidataTabularDataSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: this.value,
                type: 'string'
            } : undefined,
            datatype: this.datatype
        }) as WikidataTabularDataSnak;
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
    equals(other: TabularDataSnak): boolean {
        return this.equalsWith(other, () => this.value === other.value);
    }
}
