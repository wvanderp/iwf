import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
    Alias,
    Description,
    Item,
    Label,
    Reference,
    SiteLink,
    Statement,
    StringSnak,
    WikibaseItemSnak
} from '../../src';

const dataDirectory = path.join(__dirname, 'data');

/**
 * Loads a real Wikidata item from the test data.
 *
 * @param name The name of the file without its extension.
 * @returns The item.
 * @example
 *     const berlin = readItem('Berlin');
 */
function readItem(name: string): Item {
    const { entities } = JSON.parse(readFileSync(path.join(dataDirectory, `${name}.json`), 'utf8')) as {
        entities: Record<string, ConstructorParameters<typeof Item>[0]>
    };
    return new Item(Object.values(entities)[0]);
}

describe('Item equality', () => {
    it.each(['Berlin', 'BoltzmannConstant', 'DingDongBell', 'Earth', 'F1NN5TER', 'NewYork', 'human'])(
        'considers %s equal to its identical copy',
        (name) => {
            const item = readItem(name);
            const copy = new Item(item.toJSON());

            expect(item.equals(copy)).toBe(true);
            expect(item.diff(copy)).toStrictEqual([]);
        }
    );

    it.each<[string, (item: Item) => void]>([
        ['a changed label', (item) => { item.labels[0].value = 'changed'; }],
        ['a removed label', (item) => { item.labels.pop(); }],
        ['a changed description', (item) => { item.descriptions[0].value = 'changed'; }],
        ['a changed alias', (item) => { item.aliases[0].value = 'changed'; }],
        ['an added alias', (item) => { item.aliases.push(Alias.fromString('en', 'added')); }],
        ['a changed statement', (item) => { item.statements[0].rank = 'deprecated'; }],
        ['a changed sitelink title', (item) => { item.sitelinks[0].title = 'changed'; }],
        ['changed sitelink badges', (item) => { item.sitelinks[0].badges.push('Q17437796'); }],
        ['a removed sitelink', (item) => { item.sitelinks.pop(); }]
    ])('notices %s', (_name, edit) => {
        const item = readItem('Berlin');
        const edited = new Item(item.toJSON());
        edit(edited);

        expect(item.equals(edited)).toBe(false);
        expect(edited.equals(item)).toBe(false);
    });

    it('considers an item equal to its copy when languages and properties were added alternately', () => {
        const item = Item.fromNothing();
        item.aliases.push(
            Alias.fromString('en', 'a'),
            Alias.fromString('nl', 'b'),
            Alias.fromString('en', 'c')
        );
        const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        const snaks = [
            StringSnak.fromString('P10', 'a'),
            StringSnak.fromString('P20', 'b'),
            StringSnak.fromString('P10', 'c')
        ];
        statement.qualifiers.push(...snaks);
        const reference = Reference.fromSnaks([]);
        reference.snaks.push(...snaks);
        statement.references.push(reference);
        item.addStatement([
            statement,
            Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q2')),
            Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q3'))
        ]);

        expect(item.equals(new Item(item.toJSON()))).toBe(true);
    });

    it('still notices the order of values within a property', () => {
        const first = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        const second = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q2'));
        const left = Item.fromNothing();
        const right = Item.fromNothing();
        left.addStatement([first, second]);
        right.addStatement([second, first]);

        expect(left.equals(right)).toBe(false);
    });

    it('does not share the order of qualifiers and reference snaks with a copy', () => {
        const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        statement.qualifiersOrder = ['P10'];
        const reference = Reference.fromSnaks([]);
        reference.snaksOrder = ['P10'];
        statement.references.push(reference);
        const copy = new Statement(statement.toJSON());

        copy.qualifiersOrder.push('P20');
        copy.references[0].snaksOrder?.push('P20');

        expect(statement.qualifiersOrder).toStrictEqual(['P10']);
        expect(statement.references[0].snaksOrder).toStrictEqual(['P10']);
        expect(statement.equals(copy)).toBe(false);
    });

    it('does not change exported JSON when the item is edited afterwards', () => {
        const item = Item.fromNothing();
        const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        statement.qualifiersOrder = ['P10'];
        item.addStatement(statement);
        item.sitelinks.push(SiteLink.fromString('enwiki', 'Page', ['Q1']));
        const json = item.toJSON();
        const before = structuredClone(json);

        statement.qualifiersOrder.push('P20');
        item.sitelinks[0].badges.push('Q2');

        expect(json).toStrictEqual(before);
    });

    it('compares items with labels and descriptions built separately', () => {
        const left = Item.fromNothing();
        left.labels.push(Label.fromString('en', 'label'));
        left.descriptions.push(Description.fromString('en', 'description'));
        const right = Item.fromNothing();
        right.labels.push(Label.fromString('en', 'label'));
        right.descriptions.push(Description.fromString('en', 'description'));

        expect(left.equals(right)).toBe(true);
    });
});

describe('sitelink equality', () => {
    it('ignores the URL, because Wikidata derives it from the site and title', () => {
        const fetched = SiteLink.fromString('enwiki', 'New York', [], 'https://en.wikipedia.org/wiki/New_York');

        expect(fetched.equals(SiteLink.fromString('enwiki', 'New York'))).toBe(true);
    });

    it('can compare sitelinks to sites that Wikidata does not know', () => {
        const siteLink = SiteLink.fromString('mycustomwiki', 'Page');

        expect(siteLink.equals(SiteLink.fromString('mycustomwiki', 'Page'))).toBe(true);
    });
});

describe('modification date', () => {
    const originalTimezone = process.env.TZ;

    afterEach(() => {
        if (originalTimezone === undefined) {
            delete process.env.TZ;
        } else {
            process.env.TZ = originalTimezone;
        }
    });

    it.each(['Pacific/Kiritimati', 'Asia/Kolkata', 'America/Los_Angeles', 'UTC'])(
        'is written in UTC when the computer is in %s',
        (timezone) => {
            process.env.TZ = timezone;

            for (const modified of ['2019-12-31T23:45:07Z', '2020-01-01T00:15:07Z']) {
                const item = new Item({ type: 'item', modified });

                expect(item.toJSON().modified).toBe(modified);
                expect(item.equals(new Item(item.toJSON()))).toBe(true);
            }
        }
    );
});
