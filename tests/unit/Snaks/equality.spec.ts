import { Item, MathSnak, Snak, Statement, StringSnak } from '../../../src';
import snakGenerator from '../../../src/utils/snakGenerator';
import * as examples from '../testUtils/examples/snaks';

const exampleSnaks: [string, Snak][] = Object.values(examples).map((snak) => [snak.datatype, snak]);

/**
 * Creates a snak without a value for the same property and datatype as another snak.
 *
 * @param snak The snak to take the property and datatype from.
 * @param snaktype The kind of snak without a value.
 * @returns The snak without a value.
 * @example
 *     const unknown = withoutValue(snak, 'somevalue');
 */
function withoutValue(snak: Snak, snaktype: 'somevalue' | 'novalue'): Snak {
    return snakGenerator({ snaktype, property: snak.property, datatype: snak.datatype });
}

describe('snak equality', () => {
    it('covers all 18 datatypes', () => {
        expect(new Set(exampleSnaks.map(([datatype]) => datatype)).size).toBe(18);
    });

    describe.each(exampleSnaks)('%s', (_datatype, snak) => {
        const unknownValue = withoutValue(snak, 'somevalue');
        const noValue = withoutValue(snak, 'novalue');

        it('is equal to an identical copy', () => {
            expect(snak.equals(snakGenerator(snak.toJSON()))).toBe(true);
            expect(unknownValue.equals(withoutValue(snak, 'somevalue'))).toBe(true);
            expect(noValue.equals(withoutValue(snak, 'novalue'))).toBe(true);
        });

        it('distinguishes an unknown value, no value, and an actual value', () => {
            expect(unknownValue.equals(noValue)).toBe(false);
            expect(noValue.equals(unknownValue)).toBe(false);
            expect(snak.equals(unknownValue)).toBe(false);
            expect(noValue.equals(snak)).toBe(false);
        });

        it('ignores a leftover value once the snak no longer has one', () => {
            const cleared: Snak = snakGenerator(snak.toJSON());
            cleared.snaktype = 'somevalue';

            expect(cleared.toJSON()).toStrictEqual(unknownValue.toJSON());
            expect(cleared.equals(unknownValue)).toBe(true);
        });

        it('distinguishes properties', () => {
            const other = withoutValue(snak, 'novalue');
            other.property = 'P999999';

            expect(noValue.equals(other)).toBe(false);
        });
    });

    it('distinguishes datatypes that store their value in the same way', () => {
        const text = StringSnak.fromString('P1', 'x');
        const math = new MathSnak({
            snaktype: 'value', property: 'P1', datatype: 'math', datavalue: { value: 'x', type: 'string' }
        });

        expect((text as Snak).equals(math)).toBe(false);
    });

    it('makes a statement change from unknown value to no value visible in Item.diff()', () => {
        const statement = Statement.fromSnak(withoutValue(examples.exampleWikibaseItemSnak, 'somevalue'));
        const original = Item.fromNothing();
        original.addStatement(statement);
        const edited = new Item(original.toJSON());
        edited.statements[0].mainsnak.snaktype = 'novalue';

        expect(original.statements[0].equals(edited.statements[0])).toBe(false);
        expect(original.diff(edited)).not.toStrictEqual([]);
    });
});
