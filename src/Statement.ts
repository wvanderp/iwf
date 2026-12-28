import { StatementSchema } from '@wvanderp/wikibase-datamodel-types/zod';

import { Statement as wikidataStatement, Qualifiers as wikidataQualifiers } from './types/wikidata';
import Reference from './Reference';
import Snak from './Snak';
import { Snaks } from './types/SnaksType';
import { PString } from './types/strings';
import arrayEqual, { arrayEqualWith } from './utils/arrayEqual';
import groupInOrder from './utils/groupInOrder';
import normalizeOutput from './utils/normalizeOutput';
import snakGenerator from './utils/snakGenerator';
import sha256 from './utils/hash';

/**
 * @class
 */
export default class Statement {
    /** A place to store the internalID so that it does not change if the contents of the object change */
    private _internalID = '';

    id: string | undefined;

    type: 'statement';

    rank: 'normal' | 'preferred' | 'deprecated';

    mainsnak: Snaks;

    references: Reference[];

    qualifiers: Snak[];

    qualifiersOrder: string[];

    /**
     * @param statement The statement in a JSON format
     * @throws {Error} If statement fields or nested snaks fail Wikidata schema validation,
     * including unsupported datatypes or value snaks without a datavalue.
     * @example
     *     const statement = new Statement(json);
     */
    constructor(statement: wikidataStatement) {
        StatementSchema.parse(statement);

        this.id = statement.id;
        this.type = statement.type;

        this.qualifiers = Object.values(statement.qualifiers ?? {})
            .flat()
            .map((snak) => snakGenerator(snak));

        this.qualifiersOrder = [...(statement['qualifiers-order'] ?? [])];

        this.rank = statement.rank;
        this.mainsnak = snakGenerator(statement.mainsnak);
        this.references = statement.references
            ? Object.values(statement.references).map((reference) => new Reference(reference))
            : [];
    }

    /**
     * Gets the unique hash of the statement.
     *
     * @returns The ID
     */
    public get internalID(): string {
        if (this._internalID === '') {
            this._internalID = sha256(JSON.stringify(this.toJSON()));
        }

        return this._internalID;
    }

    /**
     * Gets the property of the statement.
     *
     * @returns The property of the statement
     * @example
     * const property = statement.property;
     */
    public get property(): PString | undefined {
        return this.mainsnak.property;
    }

    /**
     * @returns The statement in a JSON format
     * @example
     *      const json = statement.toJSON();
     */
    toJSON(): wikidataStatement {
        const references = this.references.map((reference) => reference.toJSON());
        const qualifiers = this.qualifiers
            .map((qualifier) => qualifier.toJSON())
            .reduce<wikidataQualifiers>(
                (accumulator, value) => {
                    if (!(value.property in accumulator)) {
                        accumulator[value.property] = [];
                    }

                    accumulator[value.property].push(value);

                    return accumulator;
                },
                {}
            );

        return normalizeOutput({
            mainsnak: this.mainsnak.toJSON(),
            type: this.type,
            qualifiers: Object.keys(qualifiers).length === 0 ? undefined : qualifiers,
            'qualifiers-order': this.qualifiersOrder.length === 0 ? undefined : [...this.qualifiersOrder],
            id: this.id,
            rank: this.rank,
            references: references.length === 0 ? undefined : references
        });
    }

    /**
     * Creates a statement from a snak.
     *
     * @param snak The snak for the statement
     * @returns The statement
     * @example
     *  const statement = Statement.fromSnak(snak);
     */
    static fromSnak(snak: Snak): Statement {
        return new Statement({
            mainsnak: snak.toJSON(),
            type: 'statement',
            rank: 'normal'
        });
    }

    /**
     * Compares this statement with another statement.
     *
     * @param other The other statement
     * @returns True if the two statements are equal
     * @example
     *   if (statement1.equals(statement2)) {
     *      // do something
     *   }
     */
    equals(other: Statement): boolean {
        const idEqual = this.id === other.id;
        const typeEqual = this.type === other.type;
        const rankEqual = this.rank === other.rank;
        const qualifiersOrderEqual = arrayEqual(this.qualifiersOrder, other.qualifiersOrder);
        // Compare as plain snaks, because TypeScript cannot call equals() on a union of all snak classes.
        const snakEqual = (this.mainsnak as Snak).equals(other.mainsnak);
        const referencesEqual = arrayEqualWith(
            this.references,
            other.references,
            (a: Reference, b: Reference) => a.equals(b)
        );
        const qualifiersEqual = arrayEqualWith(
            groupInOrder(this.qualifiers, (snak) => snak.property),
            groupInOrder(other.qualifiers, (snak) => snak.property),
            (a: Snak, b: Snak) => a.equals(b)
        );

        return idEqual
            && typeEqual
            && rankEqual
            && qualifiersOrderEqual
            && snakEqual
            && referencesEqual
            && qualifiersEqual;
    }
}
