import fs from 'fs';
import path from 'path';
import type { Item as WikidataItem } from '@wvanderp/wikibase-datamodel-types';

import {
    Alias,
    Description,
    Item, Label, SiteLink, Statement, WikibaseItemSnak,
    URLSnak,
    WikibaseLexemeSnak
} from '../../src';

const testFiles = fs.readdirSync(path.resolve(__dirname, './data/'));

interface EntityData {
    entities: Record<string, WikidataItem>;
}

/**
 * Reads a Wikidata item fixture from the unit test data directory.
 *
 * @param file The fixture filename.
 * @returns The first entity in the fixture.
 * @example
 *     const item = readEntity('Earth.json');
 */
function readEntity(file: string): WikidataItem {
    const contents = JSON.parse(
        fs.readFileSync(path.resolve(__dirname, `./data/${file}`)).toString('utf8')
    ) as unknown as EntityData;

    return contents.entities[Object.keys(contents.entities)[0]];
}

describe('load data into the model', () => {
    for (const file of testFiles) {
        it(`should return the same contents with as was ingested from ${file}`, () => {
            const wikidataJSON = readEntity(file);
            const item = new Item(wikidataJSON);

            expect(item.toJSON()).toStrictEqual(wikidataJSON);
        });
    }
});

describe('lexeme valued statements', () => {
    it('should load P6553 (personal pronoun) statements as WikibaseLexemeSnaks', () => {
        const item = new Item(readEntity('F1NN5TER.json'));

        const pronouns = item.statements
            .filter((statement) => statement.property === 'P6553')
            .map((statement) => statement.mainsnak);

        expect(pronouns.every((snak) => snak instanceof WikibaseLexemeSnak)).toBe(true);
        expect(pronouns.map((snak) => (snak as WikibaseLexemeSnak).id)).toEqual(['L485', 'L484']);
    });
});

describe('constructor', () => {
    it('should normalize omitted entity collections to empty collections', () => {
        const item = new Item({
            type: 'item',
            id: 'Q1'
        });

        expect(item.labels).toEqual([]);
        expect(item.descriptions).toEqual([]);
        expect(item.aliases).toEqual([]);
        expect(item.statements).toEqual([]);
        expect(item.sitelinks).toEqual([]);
        expect(item.toJSON()).toStrictEqual({
            type: 'item',
            id: 'Q1',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: {},
            sitelinks: {}
        });
    });

    it('should describe the fields that toJSON actually returns', () => {
        const json = Item.fromNothing().toJSON();

        expectTypeOf(json.id).toEqualTypeOf<import('../../src/types/strings').QString | undefined>();
        expectTypeOf(json.labels).not.toEqualTypeOf<undefined>();
        expectTypeOf(json.descriptions).not.toEqualTypeOf<undefined>();
        expectTypeOf(json.aliases).not.toEqualTypeOf<undefined>();
        expectTypeOf(json.claims).not.toEqualTypeOf<undefined>();
        expectTypeOf(json.sitelinks).not.toEqualTypeOf<undefined>();
        expect(json).toMatchObject({
            labels: {}, descriptions: {}, aliases: {}, claims: {}, sitelinks: {}
        });
    });

    it('should throw an error the id of the item is a string but not a QString', () => {
        const item = Item.fromNothing();
        const json = item.toJSON();
        // @ts-expect-error Deliberately exercise runtime validation with an invalid ID.
        json.id = 'string';

        expect(() => new Item(json)).toThrow();
    });

    it('should throw an error the id of the item is no string at all', () => {
        const item = Item.fromNothing();
        const json = item.toJSON();
        // @ts-expect-error it is for the test
        json.id = 11;

        expect(() => new Item(json)).toThrow();
    });

    it('should NOT throw an error the id of the item is a QString', () => {
        const item = Item.fromNothing();
        const json = item.toJSON();
        json.id = 'Q11';

        expect(() => new Item(json)).not.toThrow();
    });
});

describe('internalID', () => {
    it('should be the hash of the json', () => {
        const item = Item.fromNothing();
        expect(item.internalID).toEqual('56930c1612485547e470e865fd3480c567ac570d5ac7e52aeaf6927be51b02a6');
    });

    it('should not change when the item changes', () => {
        const item = Item.fromNothing();
        const internalId = item.internalID;
        item.aliases.push(Alias.fromString('en', 'foo'));
        expect(item.internalID).toEqual(internalId);
    });
});

describe('getLabel', () => {
    it('should find a label if it is present', () => {
        const item = Item.fromNothing();
        item.labels.push(Label.fromString('en', 'Jesus'));

        const findLabel = item.findLabel('en');

        expect(findLabel?.language).toEqual('en');
        expect(findLabel?.value).toEqual('Jesus');
    });

    it('should find a label if it is present but an other is', () => {
        const item = Item.fromNothing();
        item.labels.push(Label.fromString('en', 'Jesus'));

        const findLabel = item.findLabel('fr');

        expect(findLabel).toEqual(undefined);
    });

    it('should find a label if it is not present', () => {
        const item = Item.fromNothing();

        const findLabel = item.findLabel('en');

        expect(findLabel).toEqual(undefined);
    });

    it('should find a label if the selected language is not present but the Multiple language is', () => {
        const item = Item.fromNothing();
        item.labels.push(Label.fromString('mul', 'Jesus'));

        const findLabel = item.findLabel('en');

        expect(findLabel?.language).toEqual('mul');
        expect(findLabel?.value).toEqual('Jesus');
    });
});

describe('findDescription', () => {
    it('should find a description if it is present', () => {
        const item = Item.fromNothing();
        item.descriptions.push(Description.fromString('en', 'the son of god'));

        const found = item.findDescription('en');

        expect(found?.language).toEqual('en');
        expect(found?.value).toEqual('the son of god');
    });

    it('should return undefined if the description in the requested language is absent', () => {
        const item = Item.fromNothing();
        item.descriptions.push(Description.fromString('en', 'the son of god'));

        const found = item.findDescription('fr');

        expect(found).toEqual(undefined);
    });

    it('should return undefined when there are no descriptions', () => {
        const item = Item.fromNothing();
        const found = item.findDescription('en');
        expect(found).toEqual(undefined);
    });
});

describe('findAlias', () => {
    it('should find aliases for a language if present', () => {
        const item = Item.fromNothing();
        item.aliases.push(Alias.fromString('en', 'Messiah'));

        const found = item.findAliases('en');

        expect(found.length).toEqual(1);
        expect(found[0].language).toEqual('en');
        expect(found[0].value).toEqual('Messiah');
    });

    it('should return empty array if the alias in the requested language is absent', () => {
        const item = Item.fromNothing();
        item.aliases.push(Alias.fromString('en', 'Messiah'));

        const found = item.findAliases('fr');

        expect(found).toEqual([]);
    });

    it('should return empty array when there are no aliases', () => {
        const item = Item.fromNothing();
        const found = item.findAliases('en');
        expect(found).toEqual([]);
    });

    it('should return mul aliases when specific language is absent but mul is present', () => {
        const item = Item.fromNothing();
        item.aliases.push(Alias.fromString('mul', 'universal alias'));

        const found = item.findAliases('en');

        expect(found.length).toEqual(1);
        expect(found[0].language).toEqual('mul');
        expect(found[0].value).toEqual('universal alias');
    });

    it('should return multiple aliases for the same language', () => {
        const item = Item.fromNothing();
        item.aliases.push(
            Alias.fromString('en', 'Messiah'),
            Alias.fromString('en', 'Christ')
        );

        const found = item.findAliases('en');

        expect(found.length).toEqual(2);
        expect(new Set(found.map((a) => a.value))).toEqual(new Set(['Christ', 'Messiah']));
    });
});

describe('addStatement', () => {
    it('should add a statement', () => {
        const item = Item.fromNothing();
        item.addStatement(Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q11')));

        expect(item.statements.length).toEqual(1);
        expect(item.statements[0].equals(Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q11')))).toBe(true);
    });

    it('should add an array of statements', () => {
        const item = Item.fromNothing();
        item.addStatement([
            Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q11')),
            Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q12')),
        ]);

        expect(item.statements.length).toEqual(2);
        expect(item.statements[0].equals(Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q11')))).toBe(true);
        expect(item.statements[1].equals(Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q12')))).toBe(true);
    });
});

// used for both removeStatement and removeStatements
let item = Item.fromNothing();
let statement1 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.wikidata.org/'));
let statement2 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://en.wikipedia.org/'));
let statement3 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://nl.wikipedia.org/'));

describe('removeStatement', () => {
    beforeEach(() => {
        item = Item.fromNothing();
        statement1 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.wikidata.org/'));
        statement2 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://en.wikipedia.org/'));
        statement3 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://nl.wikipedia.org/'));

        item.statements.push(statement1, statement2, statement3);
    });

    it('should remove a statement if it is present', () => {
        item.removeStatement(statement2);

        expect(item.statements.length).toEqual(2);
        expect(item.statements[0].equals(statement1)).toBe(true);
        expect(item.statements[1].equals(statement3)).toBe(true);
    });

    it('should not remove a statement if it is not present', () => {
        item.removeStatement(Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.google.com/')));

        expect(item.statements.length).toEqual(3);
        expect(item.statements[0].equals(statement1)).toBe(true);
        expect(item.statements[1].equals(statement2)).toBe(true);
        expect(item.statements[2].equals(statement3)).toBe(true);
    });
});

describe('removeStatements', () => {
    beforeEach(() => {
        item = Item.fromNothing();
        statement1 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.wikidata.org/'));
        statement2 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://en.wikipedia.org/'));
        statement3 = Statement.fromSnak(URLSnak.fromURL('P232', 'https://nl.wikipedia.org/'));
        item.statements.push(statement1, statement2, statement3);
    });

    it('should remove a array of statements if they are present', () => {
        item.removeStatements([statement1, statement3]);

        expect(item.statements.length).toEqual(1);
        expect(item.statements[0].equals(statement2)).toBe(true);
    });

    it('should remove every statement when given the statements of the item itself', () => {
        item.removeStatements(item.statements);

        expect(item.statements).toEqual([]);
    });

    it('should not remove a array of statements if they are not present', () => {
        item.removeStatements([
            Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.google.com/')),
            Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.twitter.com/')),
        ]);

        expect(item.statements.length).toEqual(3);
        expect(item.statements[0].equals(statement1)).toBe(true);
        expect(item.statements[1].equals(statement2)).toBe(true);
        expect(item.statements[2].equals(statement3)).toBe(true);
    });

    it('should remove some of the statements if some are present', () => {
        item.removeStatements([
            Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.google.com/')),
            statement1,
            Statement.fromSnak(URLSnak.fromURL('P232', 'https://www.twitter.com/')),
            statement3,
        ]);

        expect(item.statements.length).toEqual(1);
        expect(item.statements[0].equals(statement2)).toBe(true);
    });
});

describe('equals', () => {
    it('two different items should not be equal', () => {
        const wikidataJSON1 = readEntity(testFiles[0]);
        const item1 = new Item(wikidataJSON1);

        const wikidataJSON2 = readEntity(testFiles[2]);
        const item2 = new Item(wikidataJSON2);

        expect(item1.equals(item2)).toBe(false);
    });

    it('two of the same item should be equal', () => {
        const wikidataJSON1 = readEntity(testFiles[0]);
        const item1 = new Item(wikidataJSON1);

        expect(item1.equals(item1)).toBe(true);
    });

    it('two empty items should be equal', () => {
        const item1 = Item.fromNothing();
        const item2 = Item.fromNothing();

        expect(item1.equals(item2)).toBe(true);
    });

    it('two items should be equal with different statements should not be equal', () => {
        const item1 = Item.fromNothing();
        item1.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));

        const item2 = Item.fromNothing();
        item2.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q2')));

        expect(item1.equals(item2)).toBe(false);
    });

    it('two items should be equal with the same statements should be equal', () => {
        const item1 = Item.fromNothing();
        item1.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));
        const item2 = Item.fromNothing();
        item2.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));

        expect(item1.equals(item2)).toBe(true);
    });
});

describe('diff', () => {
    it('should find the differences between two different items', () => {
        const item1 = Item.fromNothing();
        const item2 = Item.fromNothing();

        item1.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));
        item2.statements.push(
            Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q1')),
            Statement.fromSnak(WikibaseItemSnak.fromID('P3', 'Q1'))
        );

        item1.labels.push(Label.fromString('en', 'Jesus'));
        item2.labels.push(Label.fromString('en', 'Jesus'));

        item1.labels.push(Label.fromString('de', 'Jesus'));
        item2.labels.push(Label.fromString('fr', 'Jesus'));

        item1.labels.push(Label.fromString('nl', 'Jesus'));
        item2.labels.push(Label.fromString('nl', 'de zoon van god'));

        const diff = item1.diff(item2);
        expect(diff).toStrictEqual([
            {
                type: 'label',
                action: 'remove',
                parentID: 'unknown',
                old: {
                    language: 'de',
                    value: 'Jesus'
                }
            },
            {
                type: 'label',
                action: 'update',
                parentID: 'unknown',
                old: {
                    language: 'nl',
                    value: 'Jesus'
                },
                new: {
                    language: 'nl',
                    value: 'de zoon van god'
                }
            },
            {
                type: 'label',
                action: 'add',
                parentID: 'unknown',
                new: {
                    language: 'fr',
                    value: 'Jesus'
                }
            },
            {
                action: 'add',
                parentID: 'unknown',
                type: 'statement',
                new: {
                    mainsnak: {
                        snaktype: 'value',
                        property: 'P2',
                        datavalue: {
                            value: {
                                'entity-type': 'item',
                                'numeric-id': 1,
                                id: 'Q1'
                            },
                            type: 'wikibase-entityid'
                        },
                        datatype: 'wikibase-item'
                    },
                    type: 'statement',
                    rank: 'normal'
                }
            },
            {
                action: 'add',
                parentID: 'unknown',
                type: 'statement',
                new: {
                    mainsnak: {
                        snaktype: 'value',
                        property: 'P3',
                        datavalue: {
                            value: {
                                'entity-type': 'item',
                                'numeric-id': 1,
                                id: 'Q1'
                            },
                            type: 'wikibase-entityid'
                        },
                        datatype: 'wikibase-item'
                    },
                    type: 'statement',
                    rank: 'normal'
                }
            },
            {
                action: 'remove',
                parentID: 'unknown',
                type: 'statement',
                old: {
                    mainsnak: {
                        snaktype: 'value',
                        property: 'P1',
                        datavalue: {
                            value: {
                                'entity-type': 'item',
                                'numeric-id': 1,
                                id: 'Q1'
                            },
                            type: 'wikibase-entityid'
                        },
                        datatype: 'wikibase-item'
                    },
                    type: 'statement',
                    rank: 'normal'
                }
            }
        ]);
    });

    it('should not find differences when there aren\'t any', () => {
        const item1 = Item.fromNothing();
        item1.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));
        item1.labels.push(Label.fromString('en', 'Jesus'));
        item1.descriptions.push(Description.fromString('en', 'the son of god'));
        item1.sitelinks.push(SiteLink.fromString('enwiki', 'Jesus'));
        item1.aliases.push(Alias.fromString('en', 'Jesus'));

        const item2 = Item.fromNothing();
        item2.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')));
        item2.labels.push(Label.fromString('en', 'Jesus'));
        item2.descriptions.push(Description.fromString('en', 'the son of god'));
        item2.sitelinks.push(SiteLink.fromString('enwiki', 'Jesus'));
        item2.aliases.push(Alias.fromString('en', 'Jesus'));

        const diff = item1.diff(item2);

        expect(diff).toStrictEqual([]);
    });
});

describe('Edge cases according to O1', () => {
    it('should handle an item with an empty string label', () => {
        const item1 = Item.fromNothing();
        item1.labels.push(Label.fromString('en', ''));
        expect(item1.findLabel('en')?.value).toEqual('');
    });

    it('should handle removing a statement from an item that has no statements', () => {
        const item1 = Item.fromNothing();
        expect(() => item1.removeStatement(Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1')))).not.toThrow();
    });

    it('should handle adding multiple identical statements', () => {
        const item1 = Item.fromNothing();
        const s1 = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        item1.addStatement(s1);
        item1.addStatement(s1);
        expect(item1.statements.length).toBe(2);
    });

    it('should consider items with statements in different order as equal if statements are the same', () => {
        const item1 = Item.fromNothing();
        const item2 = Item.fromNothing();
        const s1 = Statement.fromSnak(WikibaseItemSnak.fromID('P1', 'Q1'));
        const s2 = Statement.fromSnak(WikibaseItemSnak.fromID('P2', 'Q2'));

        item1.addStatement([s1, s2]);
        item2.addStatement([s2, s1]);

        expect(item1.equals(item2)).toBe(false);
    });

    it('should not be equal when modified dates differ', () => {
        const left = Item.fromNothing();
        const right = Item.fromNothing();

        left.modified = new Date('2024-01-01T00:00:00.000Z');

        expect(left.equals(right)).toBe(false);

        right.modified = new Date('2024-01-01T00:00:00.000Z');

        expect(left.equals(right)).toBe(true);
    });

    it('should reject null alias language arrays', () => {
        expect(() => new Item({
            type: 'item',
            labels: {},
            descriptions: {},
            aliases: {
                en: null
            },
            claims: {},
            sitelinks: {}
        } as never)).toThrow();
    });
});
