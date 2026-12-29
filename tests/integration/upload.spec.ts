import * as dotenv from 'dotenv';

import {
    Alias,
    BotPasswordAuth,
    Description,
    Item,
    Label,
    SiteLink,
    Statement,
    StringSnak,
    requestItem,
    upload
} from '../../src';
import type { UploadOptions } from '../../src';

import {
    exampleCommonsMediaSnak,
    exampleExternalIdSnak,
    exampleGeoShapeSnak,
    exampleGlobeCoordinateSnak,
    exampleMathSnak,
    exampleMonolingualTextSnak,
    exampleMusicalNotationSnak,
    exampleQuantitySnak,
    exampleStringSnak,
    exampleTabularDataSnak,
    exampleTimeSnak,
    exampleUrlSnak,
    exampleWikibaseItemSnak,
    exampleWikibasePropertySnak
} from '../unit/testUtils/examples/snaks';

dotenv.config();
declare let process: {
    env: {
        WIKIDATA_USERNAME: string;
        WIKIDATA_PASSWORD: string;
    }
};

const testServer = 'https://test.wikidata.org';
const testItem = 'Q231400';
const userAgent = 'IWF Integration Test/1.0 (https://github.com/wvanderp/iwf)';

/**
 * Uploads an item and fails when there are conflicts.
 *
 * @param item The item to upload.
 * @param options The upload options.
 * @returns The item as it was saved.
 * @example
 *     const saved = await save(item, { auth, summary, server });
 */
async function save(item: Item, options: UploadOptions): Promise<Item> {
    const result = await upload(item, options);
    if (result.status === 'conflict') throw new Error('Someone else edited the test item. Run the test again.');
    return result.item;
}

/**
 * Fetches the test item and removes everything from it.
 *
 * @returns The empty item. It remembers what was on the server, so uploading it removes that.
 * @example
 *     const item = await requestEmptyItem();
 */
async function requestEmptyItem(): Promise<Item> {
    const item = await requestItem(testItem, { server: testServer, userAgent });
    item.labels = [];
    item.descriptions = [];
    item.aliases = [];
    item.statements = [];
    item.sitelinks = [];
    return item;
}

describe('uploading to wikidata', () => {
    it(
        'should upload a item when requested',
        async function () {
            // check if the credentials are set in the environment
            expect(typeof process.env.WIKIDATA_USERNAME).toBe('string');
            expect(typeof process.env.WIKIDATA_PASSWORD).toBe('string');
            expect(process.env.WIKIDATA_USERNAME).not.toEqual('');
            expect(process.env.WIKIDATA_PASSWORD).not.toEqual('');

            // setup authentication using BotPasswordAuth
            const auth = new BotPasswordAuth({
                username: process.env.WIKIDATA_USERNAME,
                password: process.env.WIKIDATA_PASSWORD,
                userAgent: 'IWF Integration Test/1.0 (https://github.com/wvanderp/iwf)'
            });

            // write a empty item
            let item = await requestEmptyItem();

            const uploadedItem = await save(item, {
                summary: 'live test of IWF step 1 (https://github.com/wvanderp/iwf)',
                auth,
                server: testServer
            });

            expect(uploadedItem).toBeInstanceOf(Object);
            expect(uploadedItem.statements).toHaveLength(0);
            expect(uploadedItem.labels).toHaveLength(0);
            expect(uploadedItem.descriptions).toHaveLength(0);

            // fill the item with stuff
            item = uploadedItem;
            item.labels.push(
                Label.fromString('en', 'iwf integration test item'),
                Label.fromString('nl', 'iwf integratie test item')
            );

            item.descriptions.push(
                Description.fromString('en', 'this item was created by the iwf integration test'),
                Description.fromString('nl', 'dit item is gemaakt door de iwf integratie test')
            );

            item.aliases.push(
                Alias.fromString('en', 'iwf integration test item alias'),
                Alias.fromString('nl', 'iwf integratie test item alias')
            );

            // change the properties because test.wikidata.org is a test server and has different properties
            exampleCommonsMediaSnak.property = 'P50';
            exampleExternalIdSnak.property = 'P105';
            exampleGeoShapeSnak.property = 'P25413';
            exampleGlobeCoordinateSnak.property = 'P10';
            exampleMathSnak.property = 'P716';
            exampleMonolingualTextSnak.property = 'P246';
            exampleMusicalNotationSnak.property = 'P88936';
            exampleQuantitySnak.property = 'P63';
            exampleStringSnak.property = 'P11';
            exampleTabularDataSnak.property = 'P30175';
            exampleTimeSnak.property = 'P18';
            exampleUrlSnak.property = 'P21';
            exampleWikibaseItemSnak.property = 'P580';
            exampleWikibasePropertySnak.property = 'P353';

            item.statements.push(
                Statement.fromSnak(exampleCommonsMediaSnak),
                Statement.fromSnak(exampleExternalIdSnak),
                Statement.fromSnak(exampleGeoShapeSnak),
                Statement.fromSnak(exampleGlobeCoordinateSnak),
                Statement.fromSnak(exampleMathSnak),
                Statement.fromSnak(exampleMonolingualTextSnak),
                Statement.fromSnak(exampleMusicalNotationSnak),
                Statement.fromSnak(exampleQuantitySnak),
                Statement.fromSnak(exampleStringSnak),
                Statement.fromSnak(exampleTabularDataSnak),
                Statement.fromSnak(exampleTimeSnak),
                Statement.fromSnak(exampleUrlSnak),
                Statement.fromSnak(exampleWikibaseItemSnak),
                Statement.fromSnak(exampleWikibasePropertySnak)
            );

            const uploadedItem2 = await save(item, {
                summary: 'live test of IWF step 2 (https://github.com/wvanderp/iwf)',
                auth,
                server: testServer
            });

            expect(uploadedItem2).toBeInstanceOf(Object);
            expect(uploadedItem2.statements).toHaveLength(14);
            expect(uploadedItem2.labels).toHaveLength(2);
            expect(uploadedItem2.descriptions).toHaveLength(2);
            expect(uploadedItem2.aliases).toHaveLength(2);

            // leave the item cleanish
            item = await requestEmptyItem();
            item.labels.push(
                Label.fromString('en', 'iwf integration test item')
            );

            item.descriptions.push(
                Description.fromString('en', 'this item was created by the iwf integration test')
            );

            const uploadedItem3 = await save(item, {
                summary: 'live test of IWF step 3 (https://github.com/wvanderp/iwf)',
                auth,
                server: testServer
            });

            expect(uploadedItem3).toBeInstanceOf(Object);
            expect(uploadedItem3.statements).toHaveLength(0);
            expect(uploadedItem3.labels).toHaveLength(1);
            expect(uploadedItem3.descriptions).toHaveLength(1);
            expect(uploadedItem3.aliases).toHaveLength(0);
        },
        100000
    );

    it(
        'should edit the existing parts of an item',
        async function () {
            const auth = new BotPasswordAuth({
                username: process.env.WIKIDATA_USERNAME,
                password: process.env.WIKIDATA_PASSWORD,
                userAgent
            });
            const saveStep = (item: Item, step: string) => save(item, {
                summary: `live test of IWF edit: ${step} (https://github.com/wvanderp/iwf)`,
                auth,
                server: testServer
            });
            const fetchItem = () => requestItem(testItem, { server: testServer, userAgent });

            const clear = async (step: string) => {
                const emptyItem = await requestEmptyItem();
                emptyItem.labels.push(Label.fromString('en', 'iwf integration test item'));
                emptyItem.descriptions.push(
                    Description.fromString('en', 'this item was created by the iwf integration test')
                );
                return saveStep(emptyItem, step);
            };

            const filledItem = await clear('clear');
            filledItem.statements.push(
                Statement.fromSnak(StringSnak.fromString('P11', 'edited')),
                Statement.fromSnak(StringSnak.fromString('P11', 'moved')),
                Statement.fromSnak(StringSnak.fromString('P11', 'untouched'))
            );
            filledItem.aliases.push(
                Alias.fromString('en', 'first'),
                Alias.fromString('en', 'second'),
                Alias.fromString('nl', 'enige')
            );
            filledItem.sitelinks.push(
                SiteLink.fromString('enwiki', 'Zandvoort'),
                SiteLink.fromString('nlwiki', 'Zandvoort')
            );

            try {
                await saveStep(filledItem, 'fill');

                const item = await fetchItem();
                const [edited, moved, untouched] = item.statements;
                const movedId = moved.id;
                (edited.mainsnak as StringSnak).value = 'edited again';
                moved.mainsnak.property = 'P95';
                item.aliases = [Alias.fromString('en', 'first'), Alias.fromString('en', 'renamed')];
                item.sitelinks = item.sitelinks.filter((siteLink) => siteLink.site === 'enwiki');
                item.sitelinks[0].title = 'Haarlem';

                await saveStep(item, 'edit');
                const result = await fetchItem();

                const statements = result.statements.map((statement) => ({
                    id: statement.id,
                    property: statement.mainsnak.property,
                    value: (statement.mainsnak as StringSnak).value
                }));
                expect(statements).toHaveLength(3);
                expect(statements).toContainEqual({ id: edited.id, property: 'P11', value: 'edited again' });
                expect(statements).toContainEqual({ id: untouched.id, property: 'P11', value: 'untouched' });

                // a statement can't change its property, so the moved one is a new statement
                const movedStatement = statements.find((statement) => statement.property === 'P95');
                expect(movedStatement?.value).toBe('moved');
                expect(movedStatement?.id).not.toBe(movedId);

                expect(result.aliases.map((alias) => `${alias.language}:${alias.value}`)).toEqual(['en:first', 'en:renamed']);
                expect(result.sitelinks.map((siteLink) => siteLink.internalID)).toEqual(['enwiki:Haarlem']);

                // uploading an unchanged item does not create a new revision
                const unchanged = await saveStep(result, 'no change');
                expect(unchanged.lastrevid).toBe(result.lastrevid);
            } finally {
                await clear('clean up');
            }
        },
        100000
    );
});
