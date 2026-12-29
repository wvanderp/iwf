import {
    EntitySchemaSnak, QuantitySnak, WikibaseFormSnak, WikibaseItemSnak, WikibaseLexemeSnak, WikibasePropertySnak,
    WikibaseSenseSnak
} from '../../../src';

const property = 'P1';
const snaktypes = ['novalue', 'somevalue'] as const;

describe.each(snaktypes)('giving a %s snak a value', (snaktype) => {
    it.each([
        ['EntitySchemaSnak', new EntitySchemaSnak({ snaktype, property, datatype: 'entity-schema' }), 'E12', 12],
        ['WikibaseItemSnak', new WikibaseItemSnak({ snaktype, property, datatype: 'wikibase-item' }), 'Q12', 12],
        ['WikibaseLexemeSnak', new WikibaseLexemeSnak({ snaktype, property, datatype: 'wikibase-lexeme' }), 'L12', 12],
        ['WikibasePropertySnak', new WikibasePropertySnak({ snaktype, property, datatype: 'wikibase-property' }), 'P12', 12]
    ] as const)('uploads the id or numericID that is set on a %s', (_name, snak, id, numericID) => {
        (snak as { id: string }).id = id;
        expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id } } });

        snak.snaktype = snaktype;
        snak.numericID = numericID;
        expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id } } });
    });

    it('uploads the id that is set on a form or sense snak', () => {
        const form = new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' });
        const sense = new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' });

        form.id = 'L1-F2';
        sense.id = 'L1-S2';

        expect(form.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id: 'L1-F2' } } });
        expect(sense.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id: 'L1-S2' } } });
    });

    it('waits for both parts of a form or sense ID', () => {
        const form = new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' });
        const sense = new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' });

        form.lexemeId = 1;
        sense.lexemeId = 1;
        expect([form.snaktype, sense.snaktype]).toStrictEqual([snaktype, snaktype]);

        form.formId = 2;
        sense.senseId = 2;
        expect([form.id, sense.id]).toStrictEqual(['L1-F2', 'L1-S2']);
    });

    it('becomes a novalue snak when the ID of a form or sense snak is cleared', () => {
        const form = new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' });
        const sense = new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' });

        form.id = undefined;
        sense.id = undefined;

        expect([form.snaktype, sense.snaktype]).toStrictEqual(['novalue', 'novalue']);
    });

    it('uploads the amount that is set on a QuantitySnak', () => {
        const snak = new QuantitySnak({ snaktype, property, datatype: 'quantity' });

        snak.amount = 0;

        expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { amount: '+0', unit: '1' } } });
    });
});

it('becomes a novalue snak when the numericID of an EntitySchemaSnak is cleared', () => {
    const snak = EntitySchemaSnak.fromID(property, 'E12');

    snak.numericID = undefined;

    expect(snak.toJSON()).toStrictEqual({ snaktype: 'novalue', property, datatype: 'entity-schema' });
});

it('keeps bounds of zero', () => {
    expect(QuantitySnak.fromNumbers(property, 1, 0, 2).lowerBound).toBe(0);
    expect(QuantitySnak.fromNumbers(property, -1, -2, 0).upperBound).toBe(0);
    expect(QuantitySnak.fromNumbers(property, 1, null, null).toJSON().datavalue?.value)
        .toStrictEqual({ amount: '+1', unit: '1' });
});
