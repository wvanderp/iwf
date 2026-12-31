import { QuantitySnak } from '../../../src';

const quantitySnak = {
    snaktype: 'value' as const,
    property: 'P2120',
    datavalue: {
        value: {
            amount: '+6371.0',
            unit: 'http://www.wikidata.org/entity/Q828224',
            upperBound: '+6371.1',
            lowerBound: '+6370.9'
        },
        type: 'quantity' as const
    },
    datatype: 'quantity' as const
};

describe('Quantity Snak', () => {
    describe('constructor', () => {
        it('should throw when the upper bound is lower than amount', () => {
            expect(() => {
                QuantitySnak.fromNumbers('P2120', 5, 1, 4, 'Q828224');
            }).toThrow();
        });

        it('should throw when the lower bound is higher than amount', () => {
            expect(() => {
                QuantitySnak.fromNumbers('P2120', 5, 6, 7, 'Q828224');
            }).toThrow();
        });

        it('should throw when the lower bound is higher than a negative amount', () => {
            expect(() => QuantitySnak.fromNumbers('P2120', -5, -1, -4, 'Q828224')).toThrow('lowerBound');
        });

        it('should throw when the upper bound is lower than a negative amount', () => {
            expect(() => QuantitySnak.fromNumbers('P2120', -5, -6, -7, 'Q828224')).toThrow('upperBound');
        });

        it.each([2, -2])('should accept bounds with different signs around %i', (amount) => {
            expect(() => QuantitySnak.fromNumbers('P2120', amount, -6, 5, 'Q828224')).not.toThrow();
        });

        it('should not throw when there are no bounds', () => {
            expect(() => {
                QuantitySnak.fromNumbers('P2120', 5, null, null, 'Q828224');
            }).not.toThrow();
        });
    });

    describe('getters and Setters', function () {
        describe('amount', function () {
            it('get amount should return an number', function () {
                const snak = new QuantitySnak(quantitySnak);

                expect(typeof snak.amount).toEqual('number');
                expect(snak.amount).toEqual(6371);
            });

            it('the amount setter should set and format the amount right', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.amount = 11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._amount).toEqual('+11');
                expect(snak.amount).toEqual(11);
            });

            it('the amount setter should handel decimals', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.amount = 11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._amount).toEqual('+11.11');
                expect(snak.amount).toEqual(11.11);
            });

            it('the amount setter should handel negative numbers', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.amount = -11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._amount).toEqual('-11.11');
                expect(snak.amount).toEqual(-11.11);
            });

            it('the amount setter should accept and handle undefined', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.amount = undefined;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._amount).toEqual(undefined);
                expect(snak.amount).toEqual(undefined);
                expect(() => snak.toJSON()).toThrow('amount is undefined');
            });
        });

        describe('upperBound', function () {
            it('get upperBound should return an number', function () {
                const snak = new QuantitySnak(quantitySnak);

                expect(typeof snak.upperBound).toEqual('number');
                expect(snak.upperBound).toEqual(6371.1);
            });

            it('the upperBound setter should set and format the upperBound right', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.upperBound = 11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._upperBound).toEqual('+11');
                expect(snak.upperBound).toEqual(11);
            });

            it('the upperBound setter should handel decimals', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.upperBound = 11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._upperBound).toEqual('+11.11');
                expect(snak.upperBound).toEqual(11.11);
            });

            it('the upperBound setter should handel negative numbers', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.upperBound = -11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._upperBound).toEqual('-11.11');
                expect(snak.upperBound).toEqual(-11.11);
            });

            it('the upperBound setter should accept and handle undefined', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.upperBound = undefined;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._upperBound).toEqual(undefined);
                expect(snak.upperBound).toEqual(undefined);
            });
        });

        describe('lowerBound', function () {
            it('get lowerBound should return an number', function () {
                const snak = new QuantitySnak(quantitySnak);

                expect(typeof snak.lowerBound).toEqual('number');
                expect(snak.lowerBound).toEqual(6370.9);
            });

            it('the lowerBound setter should set and format the lowerBound right', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.lowerBound = 11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._lowerBound).toEqual('+11');
                expect(snak.lowerBound).toEqual(11);
            });

            it('the lowerBound setter should handel decimals', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.lowerBound = 11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._lowerBound).toEqual('+11.11');
                expect(snak.lowerBound).toEqual(11.11);
            });

            it('the lowerBound setter should handel negative numbers', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.lowerBound = -11.11;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._lowerBound).toEqual('-11.11');
                expect(snak.lowerBound).toEqual(-11.11);
            });

            it('the lowerBound setter should accept and handle undefined', function () {
                const snak = new QuantitySnak(quantitySnak);

                snak.lowerBound = undefined;

                // @ts-expect-error cant access private members in ts but in js you can
                expect(snak._lowerBound).toEqual(undefined);
                expect(snak.lowerBound).toEqual(undefined);
            });
        });
    });

    describe('toJSON', () => {
        it('should have the right JSON stringification', () => {
            const snak = new QuantitySnak(quantitySnak);

            expect(snak.toJSON()).toStrictEqual(quantitySnak);
        });

        it('should add the plus if it was not there', () => {
            const snak = QuantitySnak.fromNumbers('P1545', Number.parseInt('1', 10));

            expect(snak.toJSON()).toStrictEqual({
                snaktype: 'value',
                property: 'P1545',
                datavalue: { value: { amount: '+1', unit: '1' }, type: 'quantity' },
                datatype: 'quantity'
            });
        });

        it('should not add the plus if there is already a Plus', () => {
            const snak = QuantitySnak.fromNumbers('P1545', Number.parseInt('+1', 10));

            expect(snak.toJSON()).toStrictEqual({
                snaktype: 'value',
                property: 'P1545',
                datavalue: { value: { amount: '+1', unit: '1' }, type: 'quantity' },
                datatype: 'quantity'
            });
        });

        it('should not add the plus if there is already a minus', () => {
            const snak = QuantitySnak.fromNumbers('P1545', Number.parseInt('-1', 10));

            expect(snak.toJSON()).toStrictEqual({
                snaktype: 'value',
                property: 'P1545',
                datavalue: { value: { amount: '-1', unit: '1' }, type: 'quantity' },
                datatype: 'quantity'
            });
        });

        it('should also do the correct thing for the lower and upper bound', () => {
            const snak = QuantitySnak.fromNumbers('P1545', -1, -2, 6);

            expect(snak.toJSON()).toStrictEqual({
                snaktype: 'value',
                property: 'P1545',
                datavalue: {
                    value: {
                        amount: '-1', lowerBound: '-2', unit: '1', upperBound: '+6'
                    },
                    type: 'quantity'
                },
                datatype: 'quantity'
            });
        });

        it('should also do the correct thing for the lower and upper bound and decimals', () => {
            const snak = QuantitySnak.fromNumbers('P1545', -1.5, -2.5, 6.5);

            expect(snak.toJSON()).toStrictEqual({
                snaktype: 'value',
                property: 'P1545',
                datavalue: {
                    value: {
                        amount: '-1.5', lowerBound: '-2.5', unit: '1', upperBound: '+6.5'
                    },
                    type: 'quantity'
                },
                datatype: 'quantity'
            });
        });
    });

    describe('equals', () => {
        it('should be true if the items are equal', () => {
            const a = new QuantitySnak(quantitySnak);
            const b = new QuantitySnak(quantitySnak);

            expect(a.equals(b)).toBe(true);
        });

        it('should be false if the property changes', () => {
            const a = new QuantitySnak(quantitySnak);
            const b = new QuantitySnak(quantitySnak);

            b.property = 'P42';

            expect(a.equals(b)).toBe(false);
        });

        it('should be false if the items are NOT equal', () => {
            const snak = new QuantitySnak(quantitySnak);
            const snak2 = new QuantitySnak(quantitySnak);
            snak2.lowerBound = 4;

            expect(snak.equals(snak2)).toBe(false);
        });
    });

    describe('fromNumbers', () => {
        it('should create a snak from numbers with the minium arguments', () => {
            const snak = QuantitySnak.fromNumbers('P1215', 1);
            expect(snak.property).toEqual('P1215');
            expect(snak.amount).toEqual(1);
            expect(snak.upperBound).toEqual(undefined);
            expect(snak.lowerBound).toEqual(undefined);
            expect(snak.unit).toEqual('1');
        });
    });

    it('should create a snak from numbers and also with the maximum arguments', () => {
        const snak = QuantitySnak.fromNumbers('P1215', 1, 0.5, 2, 'Q42');
        expect(snak.property).toEqual('P1215');
        expect(snak.amount).toEqual(1);
        expect(snak.upperBound).toEqual(2);
        expect(snak.lowerBound).toEqual(0.5);
        expect(snak.unit).toEqual('http://www.wikidata.org/entity/Q42');
    });

    describe('fromNumbers on another Wikibase', () => {
        // The addresses that these sites return as `wikibase-conceptbaseuri`
        for (const conceptBaseUri of ['http://test.wikidata.org/entity/', 'https://commons.wikimedia.org/entity/']) {
            it(`should create a unit with ${conceptBaseUri}`, () => {
                const snak = QuantitySnak.fromNumbers('P1215', 1, null, null, 'Q42', conceptBaseUri);

                expect(snak.toJSON()).toStrictEqual({
                    snaktype: 'value',
                    property: 'P1215',
                    datavalue: { value: { amount: '+1', unit: `${conceptBaseUri}Q42` }, type: 'quantity' },
                    datatype: 'quantity'
                });
            });
        }

        it('should keep a quantity without a unit unitless', () => {
            const snak = QuantitySnak.fromNumbers('P1215', 1, null, null, undefined, 'http://test.wikidata.org/entity/');

            expect(snak.unit).toBe('1');
        });

        for (const conceptBaseUri of ['', 'test.wikidata.org/entity/', 'https://test.wikidata.org', 'http://test.wikidata.org/entity']) {
            it(`should reject '${conceptBaseUri}' as the start of a unit`, () => {
                expect(() => QuantitySnak.fromNumbers('P1215', 1, null, null, 'Q42', conceptBaseUri))
                    .toThrow('conceptBaseUri');
            });
        }
    });

    describe('quantity serialization branches', () => {
        it('should reject an upper bound of zero for a positive amount', () => {
            expect(() => QuantitySnak.fromNumbers('P1215', 1, 0, 0, 'Q42')).toThrow('upperBound is smaller than amount');
        });

        it('should reject a payload with a missing amount', () => {
            expect(() => new QuantitySnak({
                snaktype: 'value',
                property: 'P1215',
                datatype: 'quantity',
                datavalue: {
                    value: {
                        unit: '1'
                    },
                    type: 'quantity'
                }
            } as never)).toThrow('datavalue.value.amount');
        });

        for (const snaktype of ['novalue', 'somevalue'] as const) {
            it(`should accept a ${snaktype} snak without datavalue, as Wikidata returns it`, () => {
                const json = {
                    snaktype,
                    property: 'P1971' as const,
                    hash: 'ef7a6eb2a1b1e9bd1e15ec8b8d4bbb2d6d0cfd0e',
                    datatype: 'quantity' as const
                };
                const snak = new QuantitySnak(json);

                expect(snak.amount).toBeUndefined();
                expect(snak.toJSON()).toStrictEqual(json);
            });
        }

        it('should throw when unit is not defined', () => {
            expect(() => new QuantitySnak({
                snaktype: 'value',
                property: 'P1215',
                datatype: 'quantity',
                datavalue: {
                    value: {
                        amount: '+1'
                    },
                    type: 'quantity'
                }
            } as never)).toThrow('datavalue.value.unit');
        });

        it('should reject an empty unit', () => {
            expect(() => new QuantitySnak({
                ...quantitySnak,
                datavalue: { ...quantitySnak.datavalue, value: { ...quantitySnak.datavalue.value, unit: '' } }
            })).toThrow('unit is not defined');
        });
    });

    describe('numbers that JavaScript writes with an exponent', () => {
        // Wikibase only accepts plain decimals
        it.each([
            [1e-7, '+0.0000001'],
            [-1.5e-7, '-0.00000015'],
            [6.62607015e-34, `+0.${'0'.repeat(33)}662607015`],
            [1e21, `+1${'0'.repeat(21)}`],
            [-1.25e22, `-125${'0'.repeat(20)}`]
        ])('should write %d as a plain decimal', (number, expected) => {
            const created = QuantitySnak.fromNumbers('P2120', number, number, number);
            const edited = QuantitySnak.fromNumbers('P2120', 0);
            edited.amount = number;
            edited.lowerBound = number;
            edited.upperBound = number;

            for (const snak of [created, edited]) {
                expect(snak.toJSON().datavalue?.value).toStrictEqual({
                    amount: expected, lowerBound: expected, upperBound: expected, unit: '1'
                });
                expect(snak.amount).toBe(number);
            }
        });

        it('should accept a small lower bound for a huge amount', () => {
            expect(QuantitySnak.fromNumbers('P2120', 1e21, 5).lowerBound).toBe(5);
        });
    });
});
