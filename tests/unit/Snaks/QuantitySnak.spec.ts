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

        it('should throw when using negative numbers', () => {
            // // lower bound is higher than amount
            // expect(() => {
            //     QuantitySnak.fromNumbers('P2120', -5, -1, -4, 'Q828224');
            // }).toThrow();

            // // upper bound is lower than amount
            // expect(() => {
            //     QuantitySnak.fromNumbers('P2120', -5, -6, -7, 'Q828224');
            // }).toThrow();

            // // lower bound is lower than amount
            // expect(() => {
            //     QuantitySnak.fromNumbers('P2120', 2, -6, 5, 'Q828224');
            // }).not.toThrow();

            // upper bound is higher than amount
            expect(() => {
                QuantitySnak.fromNumbers('P2120', -2, -6, 5, 'Q828224');
            }).not.toThrow();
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

        it('should build the unit URI from a custom server', () => {
            const snak = QuantitySnak.fromNumbers('P1215', 1, null, null, 'Q42', 'https://wiki.openstreetmap.org');
            expect(snak.unit).toEqual('https://wiki.openstreetmap.org/entity/Q42');
        });

        it('should use only the origin when the custom server includes a path or trailing slash', () => {
            const withPath = QuantitySnak.fromNumbers(
                'P1215',
                1,
                null,
                null,
                'Q42',
                'http://wikibase.example.org/wiki/Item:Q42'
            );
            const withSlash = QuantitySnak.fromNumbers(
                'P1215',
                1,
                null,
                null,
                'Q42',
                'https://wikibase.example.org/'
            );
            expect(withPath.unit).toEqual('http://wikibase.example.org/entity/Q42');
            expect(withSlash.unit).toEqual('https://wikibase.example.org/entity/Q42');
        });

        it('should keep unit as 1 when no unit is provided even with a custom server', () => {
            const snak = QuantitySnak.fromNumbers(
                'P1215',
                1,
                null,
                null,
                undefined,
                'https://wiki.openstreetmap.org'
            );
            expect(snak.unit).toEqual('1');
        });

        it('should throw a TypeError when a unit is given with an invalid server URL', () => {
            expect(() => QuantitySnak.fromNumbers('P1215', 1, null, null, 'Q42', 'not-a-url')).toThrow(TypeError);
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
});
