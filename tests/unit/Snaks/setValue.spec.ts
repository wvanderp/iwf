import {
    CommonsMediaSnak, EntitySchemaSnak, ExternalIdentifierSnak, GeoShapeSnak, GlobeCoordinateSnak, Item, MathSnak,
    MonolingualTextSnak, MusicalNotationSnak, QuantitySnak, Statement, StringSnak, TabularDataSnak, TimeSnak, URLSnak,
    WikibaseFormSnak, WikibaseItemSnak, WikibaseLexemeSnak, WikibasePropertySnak, WikibaseSenseSnak
} from '../../../src';

const property = 'P1';
const snaktypes = ['novalue', 'somevalue'] as const;

/**
 * Creates an item with one statement.
 *
 * @param snak The value of the statement.
 * @returns The item.
 * @example
 *     const item = itemWith(snak);
 */
function itemWith(snak: Statement['mainsnak']): Item {
    const item = Item.fromNothing();
    item.statements = [Statement.fromSnak(snak)];
    return item;
}

it('keeps a novalue snak when its field is set to nothing', () => {
    const string = new StringSnak({ snaktype: 'novalue', property, datatype: 'string' });
    const media = new CommonsMediaSnak({ snaktype: 'novalue', property, datatype: 'commonsMedia' });

    string.value = undefined;
    media.fileName = null;

    expect(string.toJSON()).toStrictEqual({ snaktype: 'novalue', property, datatype: 'string' });
    expect(media.toJSON()).toStrictEqual({ snaktype: 'novalue', property, datatype: 'commonsMedia' });
});

it('rejects a value that is cleared, instead of claiming that there is no value', () => {
    const snak = StringSnak.fromString(property, 'old');

    snak.value = undefined;

    expect(() => new Item(itemWith(snak).toJSON())).toThrow();
});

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

    it('uploads a form or sense ID that is set in two parts', () => {
        const form = new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' });
        const sense = new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' });

        form.lexemeId = 1;
        sense.lexemeId = 1;
        expect([form.id, sense.id]).toStrictEqual([undefined, undefined]);

        form.formId = 2;
        sense.senseId = 2;

        expect(form.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id: 'L1-F2' } } });
        expect(sense.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: { id: 'L1-S2' } } });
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

    it('uploads the text that is set on a snak with a single field', () => {
        const string = new StringSnak({ snaktype, property, datatype: 'string' });
        const math = new MathSnak({ snaktype, property, datatype: 'math' });
        const music = new MusicalNotationSnak({ snaktype, property, datatype: 'musical-notation' });
        const table = new TabularDataSnak({ snaktype, property, datatype: 'tabular-data' });
        const url = new URLSnak({ snaktype, property, datatype: 'url' });
        const urlValue = new URLSnak({ snaktype, property, datatype: 'url' });
        const externalId = new ExternalIdentifierSnak({ snaktype, property, datatype: 'external-id' });
        const media = new CommonsMediaSnak({ snaktype, property, datatype: 'commonsMedia' });
        const shape = new GeoShapeSnak({ snaktype, property, datatype: 'geo-shape' });

        string.value = 'new';
        math.value = 'new';
        music.value = 'new';
        table.value = 'new';
        url.url = 'new';
        urlValue.value = 'new';
        externalId.id = 'new';
        media.fileName = 'new';
        shape.fileName = 'new';

        for (const snak of [string, math, music, table, url, urlValue, externalId, media, shape]) {
            expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value: 'new', type: 'string' } });
        }
    });

    it('uploads the fields that are set on a TimeSnak', () => {
        const snak = new TimeSnak({ snaktype, property, datatype: 'time' });
        const value = {
            time: '+2020-01-30T00:00:00Z',
            timezone: 0,
            before: 0,
            after: 0,
            precision: 11,
            calendarmodel: 'http://www.wikidata.org/entity/Q1985727'
        } as const;

        Object.assign(snak, value);

        expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value, type: 'time' } });
    });

    it('uploads the fields that are set on a GlobeCoordinateSnak', () => {
        const snak = new GlobeCoordinateSnak({ snaktype, property, datatype: 'globe-coordinate' });
        const value = { latitude: 0, longitude: 4.9, precision: 0.1, globe: 'http://www.wikidata.org/entity/Q2' };

        Object.assign(snak, value);

        expect(snak.toJSON()).toMatchObject({ snaktype: 'value', datavalue: { value, type: 'globecoordinate' } });
    });

    it('uploads the fields that are set on a MonolingualTextSnak', () => {
        const snak = new MonolingualTextSnak({ snaktype, property, datatype: 'monolingualtext' });

        snak.text = 'new';
        snak.language = 'en';

        expect(snak.toJSON())
            .toMatchObject({ snaktype: 'value', datavalue: { value: { text: 'new', language: 'en' } } });
    });

    // Leaving out a half-finished value without an error would lose the edit
    it.each([
        ['time', new TimeSnak({ snaktype, property, datatype: 'time' }), { time: '+2020-01-30T00:00:00Z' }],
        ['timezone', new TimeSnak({ snaktype, property, datatype: 'time' }), { timezone: 0 }],
        ['before', new TimeSnak({ snaktype, property, datatype: 'time' }), { before: 0 }],
        ['after', new TimeSnak({ snaktype, property, datatype: 'time' }), { after: 0 }],
        ['time precision', new TimeSnak({ snaktype, property, datatype: 'time' }), { precision: 11 }],
        [
            'calendar model',
            new TimeSnak({ snaktype, property, datatype: 'time' }),
            { calendarmodel: 'http://www.wikidata.org/entity/Q1985727' }
        ],
        ['latitude', new GlobeCoordinateSnak({ snaktype, property, datatype: 'globe-coordinate' }), { latitude: 0 }],
        ['longitude', new GlobeCoordinateSnak({ snaktype, property, datatype: 'globe-coordinate' }), { longitude: 0 }],
        ['precision', new GlobeCoordinateSnak({ snaktype, property, datatype: 'globe-coordinate' }), { precision: 1 }],
        [
            'globe',
            new GlobeCoordinateSnak({ snaktype, property, datatype: 'globe-coordinate' }),
            { globe: 'http://www.wikidata.org/entity/Q2' }
        ],
        ['text', new MonolingualTextSnak({ snaktype, property, datatype: 'monolingualtext' }), { text: 'new' }],
        ['language', new MonolingualTextSnak({ snaktype, property, datatype: 'monolingualtext' }), { language: 'en' }],
        ['upper bound', new QuantitySnak({ snaktype, property, datatype: 'quantity' }), { upperBound: 0 }],
        ['lower bound', new QuantitySnak({ snaktype, property, datatype: 'quantity' }), { lowerBound: 0 }],
        ['unit', new QuantitySnak({ snaktype, property, datatype: 'quantity' }), { unit: '1' }],
        ['form lexeme', new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' }), { lexemeId: 1 }],
        ['form', new WikibaseFormSnak({ snaktype, property, datatype: 'wikibase-form' }), { formId: 1 }],
        ['sense lexeme', new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' }), { lexemeId: 1 }],
        ['sense', new WikibaseSenseSnak({ snaktype, property, datatype: 'wikibase-sense' }), { senseId: 1 }]
    ])('rejects a value that only has a %s', (_name, snak, part) => {
        Object.assign(snak, part);

        expect(snak.snaktype).toBe('value');
        expect(() => new Item(itemWith(snak).toJSON())).toThrow();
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
