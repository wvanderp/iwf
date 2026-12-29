import { WikibaseSenseSnakSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { WikibaseSenseSnak as WikidataWikibaseSenseSnak } from '../types/wikidata';
import Snak from '../Snak';
import { PString, SenseString } from '../types/strings';
import normalizeOutput from '../utils/normalizeOutput';

/**
 * Class for the WikibaseSenseSnak.
 *
 * An example of a property of this type is P5972 (translation).
 *
 * @class
 */
export default class WikibaseSenseSnak extends Snak {
    private _lexemeId: number | undefined;

    private _senseId: number | undefined;

    datatype = 'wikibase-sense';

    /**
     * @throws {Error} If the input does not match this datatype's Wikidata schema.
     * @param snak The snak for this class in JSON format.
     * @example
     *  const snak = new WikibaseSenseSnak(json);
     */
    constructor(snak: WikidataWikibaseSenseSnak) {
        super(snak, WikibaseSenseSnakSchema);

        // example: L123-S456 -> lexemeId = 123, senseId = 456
        this._lexemeId = Number.parseInt(snak.datavalue?.value.id.split('-')[0].slice(1) ?? '', 10) || undefined;
        this._senseId = Number.parseInt(snak.datavalue?.value.id.split('-')[1].slice(1) ?? '', 10) || undefined;
    }

    /**
     * The lexeme ID will take the form L{number}-S{number}.
     *
     * @alias id
     * @returns The value of the snak.
     */
    public get id(): string | undefined {
        return this.hasValue ? `L${this._lexemeId}-S${this._senseId}` : undefined;
    }

    /**
     * @alias id
     * @param value The value of the snak.
     */
    public set id(value: string | undefined) {
        if (value === undefined) {
            this._lexemeId = undefined;
            this._senseId = undefined;
            this.snaktype = 'novalue';
            return;
        }

        this._lexemeId = Number.parseInt(value.split('-')[0].slice(1), 10);
        this._senseId = Number.parseInt(value.split('-')[1].slice(1), 10);
        this.markValueWhenComplete();
    }

    /**
     * Marks the snak as having a value once both parts of the ID are known.
     *
     * @example
     *     this.markValueWhenComplete();
     */
    private markValueWhenComplete(): void {
        if (this._lexemeId !== undefined && this._senseId !== undefined) {
            this.snaktype = 'value';
        }
    }

    /**
     * @alias lexemeId
     * @returns The value of the snak.
     */
    public get lexemeId(): number | undefined {
        return this._lexemeId;
    }

    /**
     * @alias lexemeId
     * @param value The value of the snak.
     */
    public set lexemeId(value: number | undefined) {
        if (value === undefined) {
            this.snaktype = 'novalue';
        }

        this._lexemeId = value;
        this.markValueWhenComplete();
    }

    /**
     * @alias senseId
     * @returns The value of the snak.
     */
    public get senseId(): number | undefined {
        return this._senseId;
    }

    /**
     * @alias senseId
     * @param value The value of the snak.
     */
    public set senseId(value: number | undefined) {
        if (value === undefined) {
            this.snaktype = 'novalue';
        }

        this._senseId = value;
        this.markValueWhenComplete();
    }

    /**
     *
     * @returns The snak as JSON.
     * @example
     *      const json = WikibaseSenseSnak.toJson();
     */
    toJSON(): WikidataWikibaseSenseSnak {
        return normalizeOutput({
            snaktype: this.snaktype,
            property: this.property,
            hash: this.hash,
            datavalue: this.hasValue ? {
                value: {
                    id: `L${this._lexemeId}-S${this._senseId}`,
                    'entity-type': 'sense'
                },
                type: 'wikibase-entityid'
            } : undefined,
            datatype: this.datatype
        }) as WikidataWikibaseSenseSnak;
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
    equals(other: WikibaseSenseSnak): boolean {
        return this.equalsWith(other, () => this._lexemeId === other._lexemeId
            && this._senseId === other._senseId);
    }

    /**
     * Create a new instance of the class from some basic data.
     *
     * @param property The property of the snak in 'P-form'.
     * @param id The sense ID in 'L{number}-S{number}' form.
     * @returns A new instance of the class.
     * @example
     *    const snak = WikibaseSenseSnak.fromData('P5972', 'L123-S4');
     */
    static fromData(property: PString, id: SenseString): WikibaseSenseSnak {
        return new WikibaseSenseSnak({
            snaktype: 'value',
            property,
            datatype: 'wikibase-sense',
            datavalue: {
                value: {
                    id,
                    'entity-type': 'sense'
                },
                type: 'wikibase-entityid'
            }
        });
    }
}
