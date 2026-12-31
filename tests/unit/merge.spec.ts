import {
    Alias, APIError, checkForConflicts, Description, Item, Label, Reference, SiteLink, Statement, StringSnak, upload,
    WikibaseItemSnak
} from '../../src';
import type { MergeConflict, SavedItem, UploadOptions } from '../../src';
import mergeItems from '../../src/utils/merge/mergeItems';

import FakeWikidata from './testUtils/fakeWikidata';

const options = { anonymous: true, summary: 'Test edit', userAgent: 'IwfTests/1.0' } as const;
const firstId = 'Q42$11111111-1111-1111-1111-111111111111';
const secondId = 'Q42$22222222-2222-2222-2222-222222222222';
const thirdId = 'Q42$33333333-3333-3333-3333-333333333333';

/**
 * Creates a statement with an item as value.
 *
 * @param value The value.
 * @param id The statement ID, for a statement that exists on Wikidata.
 * @returns The statement.
 * @example
 *     const statement = createStatement('Q5', firstId);
 */
function createStatement(value: `Q${number}`, id?: string): Statement {
    const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P31', value));
    statement.id = id;
    return statement;
}

/**
 * Creates the item that everyone starts from.
 *
 * @returns The item.
 * @example
 *     const wikidata = new FakeWikidata(createItem());
 */
function createItem(): Item {
    const item = Item.fromNothing();
    item.id = 'Q42';
    item.labels.push(Label.fromString('en', 'Douglas Adams'));
    item.descriptions.push(Description.fromString('en', 'writer'));
    item.aliases.push(Alias.fromString('en', 'DNA'), Alias.fromString('en', 'Bop Ad'));
    item.sitelinks.push(SiteLink.fromString('enwiki', 'Douglas Adams'));
    item.addStatement([createStatement('Q5', firstId), createStatement('Q6', secondId)]);
    return item;
}

/**
 * Finds a statement that must exist.
 *
 * @param item The item to search.
 * @param id The statement ID.
 * @returns The statement.
 * @example
 *     getStatement(item, firstId).rank = 'preferred';
 */
function getStatement(item: Item, id: string): Statement {
    const statement = item.statements.find((candidate) => candidate.id === id);
    if (!statement) throw new Error(`No statement ${id}`);
    return statement;
}

let wikidata: FakeWikidata;
let item: Item;

beforeEach(async () => {
    wikidata = new FakeWikidata(createItem());
    item = await wikidata.request();
});

afterEach(() => {
    wikidata.restore();
});

/**
 * Uploads the item and expects conflicts.
 *
 * @param uploaded The item to upload.
 * @returns The conflicts.
 * @example
 *     const [conflict] = await uploadWithConflicts();
 */
async function uploadWithConflicts(uploaded = item): Promise<MergeConflict[]> {
    const before = wikidata.uploads.length;
    const result = await upload(uploaded, options);
    if (result.status !== 'conflict') throw new Error('Expected a conflict');
    expect(result.conflicts).not.toHaveLength(0);
    expect(wikidata.uploads).toHaveLength(before);
    return result.conflicts;
}

/**
 * Uploads the item and expects that Wikidata received it.
 *
 * @param uploaded The item to upload.
 * @param extra Extra options.
 * @returns The data that Wikidata received.
 * @example
 *     const data = await uploadSuccessfully();
 */
async function uploadSuccessfully(
    uploaded = item,
    extra: Partial<Pick<UploadOptions, 'force'>> = {}
): Promise<FakeWikidata['uploads'][number]['data']> {
    const result = await upload(uploaded, { ...options, ...extra } as UploadOptions);
    expect(result.status).toBe('uploaded');
    const [received] = wikidata.uploads.slice(-1);
    return received.data;
}

describe('changes on one side', () => {
    it('sends the complete item when creating one', async () => {
        const created = createItem();
        created.id = undefined;
        created.statements = [createStatement('Q5')];

        expect(await uploadSuccessfully(created)).toStrictEqual(created.toJSON());
        expect(wikidata.uploads[0].baserevid).toBeNull();
    });

    it('sends no edits when nothing changed, even if the statements were reordered', async () => {
        item.statements.reverse();

        expect(await uploadSuccessfully()).toStrictEqual({ ...Item.fromNothing().toJSON(), id: 'Q42' });
        expect(wikidata.uploads[0].baserevid).toBe('100');
    });

    it('sends only changed languages and sites, including the complete reordered alias list', async () => {
        item.labels.push(Label.fromString('nl', 'Mine'));
        item.descriptions[0].value = 'author';
        item.descriptions.push(Description.fromString('nl', 'schrijver'));
        item.aliases.reverse();
        item.sitelinks.push(SiteLink.fromString('nlwiki', 'Mine'));
        wikidata.editBySomeoneElse((theirs) => {
            theirs.descriptions.push(Description.fromString('de', 'Schriftsteller'));
            theirs.aliases.push(Alias.fromString('de', 'Theirs'));
        });

        const data = await uploadSuccessfully();
        expect(data.labels).toStrictEqual({ nl: { language: 'nl', value: 'Mine' } });
        expect(data.descriptions).toStrictEqual(item.toJSON().descriptions);
        expect(data.aliases).toStrictEqual(item.toJSON().aliases);
        expect(data.sitelinks).toStrictEqual({ nlwiki: { site: 'nlwiki', title: 'Mine', badges: [] } });
        expect(data.claims).toStrictEqual({});
    });

    it('uploads only-local changes against the latest revision', async () => {
        getStatement(item, firstId).rank = 'preferred';
        getStatement(item, firstId).qualifiers.push(StringSnak.fromString('P1', 'x'));
        getStatement(item, firstId).references.push(Reference.fromSnaks([StringSnak.fromString('P2', 'y')]));
        item.statements = item.statements.filter(({ id }) => id !== secondId);
        item.addStatement(createStatement('Q7'));
        item.labels[0].value = 'Mine';
        item.descriptions = [];
        item.aliases = [Alias.fromString('en', 'DNA'), Alias.fromString('en', 'New')];
        item.sitelinks[0].title = 'Mine';

        const data = await uploadSuccessfully();

        expect(data.claims).toStrictEqual({
            P31: [
                item.statements[0].toJSON(),
                createStatement('Q7').toJSON(),
                { id: secondId, remove: '' }
            ]
        });
        expect(data.labels.en.value).toBe('Mine');
        expect(data.descriptions.en.value).toBe('');
        expect(data.aliases.en.map(({ value }) => value)).toStrictEqual(['DNA', 'New']);
        expect(data.sitelinks.enwiki.title).toBe('Mine');
        expect(wikidata.uploads[0].baserevid).toBe('100');
    });

    it('keeps every edit made by someone else', async () => {
        item.labels.push(Label.fromString('nl', 'Mine'));
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, firstId).rank = 'deprecated';
            theirs.statements = theirs.statements.filter(({ id }) => id !== secondId);
            theirs.addStatement(createStatement('Q8', thirdId));
            theirs.labels.push(Label.fromString('de', 'Theirs'));
            theirs.descriptions[0].value = 'theirs';
            theirs.aliases = [Alias.fromString('en', 'DNA'), Alias.fromString('fr', 'Theirs')];
            theirs.sitelinks.push(SiteLink.fromString('nlwiki', 'Theirs'));
        });

        const data = await uploadSuccessfully();

        const latest = await wikidata.request();
        const { merged } = mergeItems(item, latest);
        latest.labels.push(Label.fromString('nl', 'Mine'));
        expect(merged.toJSON()).toStrictEqual(latest.toJSON());
        expect(data).toStrictEqual({
            ...Item.fromNothing().toJSON(), id: 'Q42', labels: { nl: { language: 'nl', value: 'Mine' } }
        });
        expect(wikidata.uploads[0].baserevid).toBe('101');
    });

    it('combines edits to different parts', async () => {
        getStatement(item, firstId).rank = 'preferred';
        item.aliases.push(Alias.fromString('en', 'Mine'));
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, secondId).rank = 'deprecated';
            theirs.aliases.shift();
            theirs.aliases.push(Alias.fromString('en', 'Theirs'));
        });

        const data = await uploadSuccessfully();

        const { merged } = mergeItems(item, await wikidata.request());
        expect(merged.toJSON().claims.P31).toMatchObject([
            { id: firstId, rank: 'preferred' }, { id: secondId, rank: 'deprecated' }
        ]);
        expect(data.claims.P31).toStrictEqual([getStatement(item, firstId).toJSON()]);
        expect(data.aliases.en.map(({ value }) => value)).toStrictEqual(['Bop Ad', 'Theirs', 'Mine']);
    });
});

it('keeps our order of aliases in a language that nobody else changed', async () => {
    item.aliases.reverse();
    item.aliases.push(Alias.fromString('nl', 'Mine'));
    wikidata.editBySomeoneElse((theirs) => { theirs.aliases.push(Alias.fromString('nl', 'Theirs')); });

    const { aliases } = await uploadSuccessfully();

    expect(aliases.en.map(({ value }) => value)).toStrictEqual(['Bop Ad', 'DNA']);
    expect(aliases.nl.map(({ value }) => value)).toStrictEqual(['Theirs', 'Mine']);
});

/**
 * Makes a change of every kind, for both sides.
 *
 * @param edited The item to change.
 * @example
 *     wikidata.editBySomeoneElse(makeSameChange);
 */
function makeSameChange(edited: Item): void {
    getStatement(edited, firstId).rank = 'preferred';
    edited.statements = edited.statements.filter(({ id }) => id !== secondId);
    edited.labels[0].value = 'Same';
    edited.aliases.push(Alias.fromString('en', 'Same'));
    edited.sitelinks = [];
}

describe('the same change on both sides', () => {
    it('is not a conflict', async () => {
        makeSameChange(item);
        wikidata.editBySomeoneElse(makeSameChange);
        const latest = await wikidata.request();

        expect(checkForConflicts(item, latest)).toStrictEqual([]);
        expect(mergeItems(item, latest).merged.toJSON()).toStrictEqual(latest.toJSON());
        expect(await uploadSuccessfully()).toStrictEqual({ ...Item.fromNothing().toJSON(), id: 'Q42' });
    });

    it('does not duplicate a statement that both sides added', async () => {
        const added = createStatement('Q7');
        added.qualifiers.push(StringSnak.fromString('P1', 'x'), StringSnak.fromString('P2', 'y'));
        added.references.push(Reference.fromSnaks([StringSnak.fromString('P3', 'z')]));
        item.addStatement(added);
        wikidata.editBySomeoneElse((theirs) => {
            // Wikidata adds an ID, the order of the properties, and hashes
            const saved = new Statement({ ...added.toJSON(), id: thirdId, 'qualifiers-order': ['P1', 'P2'] });
            saved.mainsnak.hash = 'main';
            saved.qualifiers[0].hash = 'qualifier';
            saved.references[0].hash = 'reference';
            saved.references[0].snaksOrder = ['P3'];
            theirs.addStatement(saved);
        });

        const data = await uploadSuccessfully();
        const { merged } = mergeItems(item, await wikidata.request());
        expect(merged.statements.map(({ id }) => id)).toStrictEqual([firstId, secondId, thirdId]);
        expect(data.claims).toStrictEqual({});
    });

    it('adds the rest when we added an equal statement more often', async () => {
        item.addStatement([createStatement('Q7'), createStatement('Q7')]);
        wikidata.editBySomeoneElse((theirs) => { theirs.addStatement(createStatement('Q7', thirdId)); });

        const data = await uploadSuccessfully();
        expect(data.claims.P31).toStrictEqual([createStatement('Q7').toJSON()]);
    });

    it('adds a statement that equals one from before the edit', async () => {
        item.addStatement(createStatement('Q5'));

        const data = await uploadSuccessfully();
        expect(data.claims.P31).toStrictEqual([createStatement('Q5').toJSON()]);
    });

    it('sees a different order of qualifiers as a change', async () => {
        const qualifiers = [StringSnak.fromString('P1', 'x'), StringSnak.fromString('P2', 'y')];
        getStatement(item, firstId).qualifiers.push(...qualifiers);
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, firstId).qualifiers.push(...qualifiers);
            getStatement(theirs, firstId).qualifiersOrder = ['P2', 'P1'];
        });

        expect(checkForConflicts(item, await wikidata.request())).toHaveLength(1);
    });
});

describe('conflicts', () => {
    it('reports different edits to one statement with all three versions', async () => {
        getStatement(item, firstId).rank = 'preferred';
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, firstId).references.push(Reference.fromSnaks([StringSnak.fromString('P2', 'y')]));
        });

        const conflicts = await uploadWithConflicts();

        expect(conflicts).toHaveLength(1);
        const [conflict] = conflicts;
        const latest = await wikidata.request();
        expect(conflict).toMatchObject({ type: 'statement', id: firstId });
        expect(conflict.original?.toJSON()).toStrictEqual(createStatement('Q5', firstId).toJSON());
        expect(conflict.mine?.toJSON()).toStrictEqual(getStatement(item, firstId).toJSON());
        expect(conflict.theirs?.toJSON()).toStrictEqual(getStatement(latest, firstId).toJSON());
    });

    it('reports an edit against a removal, in both directions', async () => {
        getStatement(item, firstId).rank = 'preferred';
        item.statements = item.statements.filter(({ id }) => id !== secondId);
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, secondId).rank = 'preferred';
            theirs.statements = theirs.statements.filter(({ id }) => id !== firstId);
        });

        const conflicts = await uploadWithConflicts();

        expect(conflicts).toHaveLength(2);
        const byId = new Map(conflicts.map((conflict) => [conflict.type === 'statement' && conflict.id, conflict]));
        expect(byId.get(firstId)).toMatchObject({ mine: { rank: 'preferred' }, theirs: undefined });
        expect(byId.get(secondId)).toMatchObject({ mine: undefined, theirs: { rank: 'preferred' } });
    });

    it('reports labels, descriptions and sitelinks', async () => {
        item.labels[0].value = 'Mine';
        item.descriptions[0].value = 'mine';
        item.sitelinks[0].title = 'Mine';
        wikidata.editBySomeoneElse((theirs) => {
            theirs.labels[0].value = 'Theirs';
            theirs.descriptions[0].value = 'theirs';
            theirs.sitelinks = [];
        });

        expect(await uploadWithConflicts()).toMatchObject([
            { type: 'label', language: 'en', original: { value: 'Douglas Adams' }, mine: { value: 'Mine' }, theirs: { value: 'Theirs' } },
            { type: 'description', language: 'en', mine: { value: 'mine' }, theirs: { value: 'theirs' } },
            { type: 'siteLink', site: 'enwiki', mine: { title: 'Mine' }, theirs: undefined }
        ]);
    });

    it('reports a statement that moved to another property while someone else edited it', async () => {
        getStatement(item, firstId).mainsnak = WikibaseItemSnak.fromID('P279', 'Q5');
        wikidata.editBySomeoneElse((theirs) => { getStatement(theirs, firstId).rank = 'deprecated'; });

        const [conflict] = await uploadWithConflicts();
        expect(conflict).toMatchObject({ type: 'statement', id: firstId, mine: undefined });
        conflict.useMine();

        const { claims } = await uploadSuccessfully();
        expect(claims.P279).toStrictEqual([
            Statement.fromSnak(WikibaseItemSnak.fromID('P279', 'Q5')).toJSON()
        ]);
        expect(claims.P31).toContainEqual({ id: firstId, remove: '' });
    });

    it('checks beforehand without network access or changes', async () => {
        getStatement(item, firstId).rank = 'preferred';
        wikidata.editBySomeoneElse((theirs) => { getStatement(theirs, firstId).rank = 'deprecated'; });
        const latest = await wikidata.request();
        const [mineBefore, latestBefore, requestsBefore] = [item.toSaved(), latest.toSaved(), wikidata.requestCount];

        const [conflict] = checkForConflicts(item, latest);
        // Changing what was reported must not change the items either
        if (conflict.type === 'statement' && conflict.mine) conflict.mine.rank = 'normal';

        expect(item.toSaved()).toStrictEqual(mineBefore);
        expect(latest.toSaved()).toStrictEqual(latestBefore);
        expect(wikidata.requestCount).toBe(requestsBefore);
        expect(wikidata.uploads).toHaveLength(0);
    });
});

describe('resolving conflicts', () => {
    beforeEach(() => {
        getStatement(item, firstId).rank = 'preferred';
        wikidata.editBySomeoneElse((theirs) => { getStatement(theirs, firstId).rank = 'deprecated'; });
    });

    it.each([
        ['useMine', 'preferred'],
        ['useTheirs', 'deprecated']
    ] as const)('uploads the version chosen with %s', async (choose, rank) => {
        const [conflict] = await uploadWithConflicts();
        conflict[choose]();

        expect(checkForConflicts(item, await wikidata.request())).toStrictEqual([]);
        const data = await uploadSuccessfully();
        const { merged } = mergeItems(item, await wikidata.request());
        expect(getStatement(merged, firstId).rank).toBe(rank);
        expect(data.claims).toStrictEqual(choose === 'useMine' ? { P31: [getStatement(item, firstId).toJSON()] } : {});
    });

    it('uploads a third answer, and keeps the last choice', async () => {
        const [conflict] = await uploadWithConflicts();
        if (conflict.type !== 'statement') throw new Error('Expected a statement');
        conflict.useMine();
        conflict.use(createStatement('Q9'));

        const data = await uploadSuccessfully();
        expect(data.claims.P31[0]).toStrictEqual(createStatement('Q9', firstId).toJSON());
    });

    it('returns only the conflicts that are left', async () => {
        item.labels[0].value = 'Mine';
        wikidata.editBySomeoneElse((theirs) => { theirs.labels[0].value = 'Theirs'; });
        const conflicts = await uploadWithConflicts();
        expect(conflicts).toHaveLength(2);

        conflicts.find(({ type }) => type === 'statement')?.useMine();

        const left = await uploadWithConflicts();
        expect(left.map(({ type }) => type)).toStrictEqual(['label']);
        left[0].useTheirs();
        const data = await uploadSuccessfully();
        expect(data.labels).toStrictEqual({});
        expect(data.claims.P31[0]).toMatchObject({ rank: 'preferred' });
    });

    it.each([
        ['someone else edits it again', () => {
            wikidata.editBySomeoneElse((theirs) => { getStatement(theirs, firstId).mainsnak = WikibaseItemSnak.fromID('P31', 'Q9'); });
        }],
        ['we edit it again', () => { getStatement(item, firstId).qualifiers.push(StringSnak.fromString('P1', 'x')); }]
    ])('asks again when %s', async (_name, edit) => {
        const [conflict] = await uploadWithConflicts();
        conflict.useMine();
        edit();

        expect(await uploadWithConflicts()).toHaveLength(1);
    });

    it('keeps the choice when another part changes', async () => {
        const [conflict] = await uploadWithConflicts();
        conflict.useMine();
        wikidata.editBySomeoneElse((theirs) => { theirs.labels.push(Label.fromString('de', 'Theirs')); });

        const data = await uploadSuccessfully();
        expect(data.labels).toStrictEqual({});
        expect(data.claims.P31).toStrictEqual([getStatement(item, firstId).toJSON()]);
    });

    it('adds a statement again, with a new ID, when we keep what someone else removed', async () => {
        wikidata.editBySomeoneElse((theirs) => { theirs.statements = []; });
        const [conflict] = await uploadWithConflicts();
        conflict.useMine();

        const { id, ...withoutId } = getStatement(item, firstId).toJSON();
        expect(id).toBe(firstId);
        const data = await uploadSuccessfully();
        expect(data.claims).toStrictEqual({ P31: [withoutId] });
    });

    it('adds a third answer for something that was removed', async () => {
        item.sitelinks[0].title = 'Mine';
        wikidata.editBySomeoneElse((theirs) => {
            theirs.statements = [];
            theirs.sitelinks = [];
        });
        const conflicts = await uploadWithConflicts();
        for (const conflict of conflicts) {
            if (conflict.type === 'statement') conflict.use(createStatement('Q9'));
            if (conflict.type === 'siteLink') conflict.useMine();
        }

        const data = await uploadSuccessfully();

        expect(data.claims).toStrictEqual({ P31: [createStatement('Q9').toJSON()] });
        expect(data.sitelinks.enwiki.title).toBe('Mine');
    });

    it('accepts third answers for the other types', async () => {
        item.labels[0].value = 'Mine';
        item.descriptions[0].value = 'mine';
        item.sitelinks[0].title = 'Mine';
        wikidata.editBySomeoneElse((theirs) => {
            theirs.labels[0].value = 'Theirs';
            theirs.descriptions[0].value = 'theirs';
            theirs.sitelinks[0].title = 'Theirs';
        });

        const conflicts = await uploadWithConflicts();
        for (const conflict of conflicts) {
            if (conflict.type === 'statement') conflict.useMine();
            if (conflict.type === 'label') conflict.use(Label.fromString('en', 'Third'));
            if (conflict.type === 'description') conflict.use(Description.fromString('en', 'third'));
            if (conflict.type === 'siteLink') conflict.use(SiteLink.fromString('enwiki', 'Third'));
        }

        const data = await uploadSuccessfully();
        expect(data.labels.en.value).toBe('Third');
        expect(data.descriptions.en.value).toBe('third');
        expect(data.sitelinks.enwiki.title).toBe('Third');
    });

    it('rejects a third answer that belongs somewhere else', async () => {
        item.labels[0].value = 'Mine';
        item.sitelinks[0].title = 'Mine';
        wikidata.editBySomeoneElse((theirs) => {
            theirs.labels[0].value = 'Theirs';
            theirs.sitelinks[0].title = 'Theirs';
        });

        const conflicts = await uploadWithConflicts();
        for (const conflict of conflicts) {
            expect(() => {
                if (conflict.type === 'statement') {
                    conflict.use(Statement.fromSnak(WikibaseItemSnak.fromID('P279', 'Q5')));
                }
                if (conflict.type === 'siteLink') conflict.use(SiteLink.fromString('nlwiki', 'Mine'));
                if (conflict.type === 'label') conflict.use(Label.fromString('nl', 'Mine'));
            }).toThrow(TypeError);
        }
        expect(await uploadWithConflicts()).toHaveLength(3);
    });
});

/**
 * Creates the JSON of the first statement with a rank.
 *
 * @param rank The rank.
 * @returns The statement as JSON.
 * @example
 *     createItemStatement('preferred');
 */
function createItemStatement(rank: Statement['rank']): ReturnType<Statement['toJSON']> {
    const statement = createStatement('Q5', firstId);
    statement.rank = rank;
    return statement.toJSON();
}

describe('force', () => {
    it('lets our version win, but keeps other edits and earlier choices', async () => {
        getStatement(item, firstId).rank = 'preferred';
        item.statements = item.statements.filter(({ id }) => id !== secondId);
        item.labels[0].value = 'Mine';
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, firstId).rank = 'deprecated';
            getStatement(theirs, secondId).rank = 'deprecated';
            theirs.addStatement(createStatement('Q8', thirdId));
            theirs.labels[0].value = 'Theirs';
        });
        const conflicts = await uploadWithConflicts();
        const label = conflicts.find(({ type }) => type === 'label');
        label?.useTheirs();

        const data = await uploadSuccessfully(item, { force: true });

        expect(data.claims.P31).toStrictEqual([
            createItemStatement('preferred'),
            { id: secondId, remove: '' }
        ]);
        expect(data.labels).toStrictEqual({});
        expect(wikidata.uploads[0].baserevid).toBe('101');
    });

    it('returns an uploaded result according to TypeScript', async () => {
        const result = await upload(item, { ...options, force: true });

        expectTypeOf(result.status).toEqualTypeOf<'uploaded'>();
        expect(result.item).toBeInstanceOf(Item);
    });

    it('cannot be combined with baseRevisionId', async () => {
        // @ts-expect-error The options ask for opposite things.
        const contradictory: UploadOptions = { ...options, force: true, baseRevisionId: 100 };

        await expect(upload(item, contradictory)).rejects.toThrow(TypeError);
        expect(wikidata.uploads).toHaveLength(0);
    });
});

/**
 * Creates an item that was built by hand.
 *
 * @returns An item with an ID, a changed label and a new statement.
 * @example
 *     const partial = createPartialItem();
 */
function createPartialItem(): Item {
    const partial = Item.fromNothing();
    partial.id = 'Q42';
    partial.labels.push(Label.fromString('en', 'Mine'), Label.fromString('nl', 'Mine'));
    partial.addStatement([createStatement('Q5'), createStatement('Q7')]);
    return partial;
}

describe('an item without an original', () => {
    it('reports everything that differs or is missing, instead of deleting it', async () => {
        const conflicts = await uploadWithConflicts(createPartialItem());

        // Q5 is on Wikidata already. New parts and missing aliases are not a conflict.
        expect(conflicts).toMatchObject([
            { type: 'label', language: 'en' },
            { type: 'description', language: 'en', mine: undefined },
            { type: 'siteLink', site: 'enwiki', mine: undefined },
            { type: 'statement', id: secondId, mine: undefined }
        ]);
        expect(conflicts.every(({ original }) => original === undefined)).toBe(true);
    });

    it('removes a missing part only when that is chosen', async () => {
        const partial = createPartialItem();
        const conflicts = await uploadWithConflicts(partial);
        for (const conflict of conflicts) {
            if (conflict.type === 'statement') conflict.useMine();
            else conflict.useTheirs();
        }

        const data = await uploadSuccessfully(partial);

        expect(data.claims.P31).toStrictEqual([
            createStatement('Q7').toJSON(), { id: secondId, remove: '' }
        ]);
        expect(data.descriptions).toStrictEqual({});
        expect(data.aliases).toStrictEqual({});
    });

    it('applies our edits and removes nothing with force', async () => {
        const data = await uploadSuccessfully(createPartialItem(), { force: true });

        expect(data.descriptions).toStrictEqual({});
        expect(data.aliases).toStrictEqual({});
        expect(data.sitelinks).toStrictEqual({});
        expect(data.labels).toMatchObject({ en: { value: 'Mine' }, nl: { value: 'Mine' } });
        expect(data.claims.P31).toStrictEqual([createStatement('Q7').toJSON()]);
    });

    it('reports a statement that is no longer on Wikidata', async () => {
        const copy = new Item(item.toJSON());
        wikidata.editBySomeoneElse((theirs) => { theirs.statements.pop(); });

        expect(await uploadWithConflicts(copy)).toMatchObject([{ type: 'statement', id: secondId, theirs: undefined }]);
    });

    it('needs no original when the item has not changed since that revision', async () => {
        const copy = new Item(item.toJSON());
        copy.labels = [];

        const data = await uploadSuccessfully(copy);
        expect(data.labels).toStrictEqual({ en: { language: 'en', value: '' } });
    });

    it('needs no original when baseRevisionId is still the latest revision', async () => {
        const partial = createPartialItem();

        await expect(upload(partial, { ...options, baseRevisionId: 100 })).resolves.toMatchObject({ status: 'uploaded' });
        expect(wikidata.uploads[0].data.descriptions.en.value).toBe('');
    });
});

describe('edits during an upload', () => {
    it('merges again after an edit conflict', async () => {
        getStatement(item, firstId).rank = 'preferred';
        wikidata.errors.push('editconflict');
        wikidata.onUpload = () => {
            wikidata.onUpload = () => {};
            wikidata.editBySomeoneElse((theirs) => { theirs.addStatement(createStatement('Q8', thirdId)); });
        };

        const { claims } = await uploadSuccessfully();

        expect(claims.P31).toStrictEqual([getStatement(item, firstId).toJSON()]);
        expect(wikidata.uploads.map(({ baserevid }) => baserevid)).toStrictEqual(['100', '101']);
    });

    it('returns a conflict that appears while uploading', async () => {
        getStatement(item, firstId).rank = 'preferred';
        wikidata.errors.push('editconflict');
        wikidata.onUpload = () => {
            wikidata.editBySomeoneElse((theirs) => { getStatement(theirs, firstId).rank = 'deprecated'; });
        };

        await expect(upload(item, options)).resolves.toMatchObject({ status: 'conflict', conflicts: [{ id: firstId }] });
        expect(wikidata.uploads).toHaveLength(1);
    });

    it('gives up after three retries', async () => {
        wikidata.errors.push(...Array.from({ length: 10 }, () => 'editconflict'));

        await expect(upload(item, options)).rejects.toMatchObject({ apiCode: 'editconflict' });
        expect(wikidata.uploads).toHaveLength(4);
    });

    it.each([
        ['another error', 'failed-save', {}],
        ['a conflict with baseRevisionId', 'editconflict', { baseRevisionId: 100 }]
    ])('does not retry after %s', async (_name, code, extra) => {
        wikidata.errors.push(code);

        await expect(upload(item, { ...options, ...extra })).rejects.toMatchObject({ apiCode: code });
        expect(wikidata.uploads).toHaveLength(1);
    });

    it('uploads the item as it was when upload() was called', async () => {
        item.labels[0].value = 'On time';
        const uploading = uploadSuccessfully();
        item.labels[0].value = 'Too late';

        const data = await uploading;
        expect(data.labels.en.value).toBe('On time');
    });

    it('is not confused by a server that still serves an older revision', async () => {
        const outdated = await wikidata.request();
        wikidata.editBySomeoneElse((theirs) => { theirs.labels[0].value = 'New'; });
        const recent = await wikidata.request();
        recent.labels[0].value = 'Mine';
        wikidata.serve(outdated);

        expect(checkForConflicts(recent, outdated)).toStrictEqual([]);
        const data = await uploadSuccessfully(recent);
        expect(data.labels.en.value).toBe('Mine');
        expect(wikidata.uploads[0].baserevid).toBe('101');
    });
});

describe('continuing after an upload', () => {
    it('remembers the returned item as the new original', async () => {
        wikidata.editBySomeoneElse((theirs) => { theirs.labels.push(Label.fromString('de', 'Theirs')); });
        const result = await upload(item, options);
        if (result.status !== 'uploaded') throw new Error('Expected no conflict');

        result.item.labels = result.item.labels.filter(({ language }) => language !== 'de');
        wikidata.editBySomeoneElse((theirs) => { theirs.descriptions[0].value = 'theirs'; });

        const data = await uploadSuccessfully(result.item);
        expect(data.labels.de.value).toBe('');
        expect(data.descriptions).toStrictEqual({});
    });
});

describe('different items', () => {
    it.each([{}, { force: true }, { baseRevisionId: 100 }])(
        'does not upload an item that was merged into another item, with %j',
        async (conflictOptions) => {
            const item = await wikidata.request();
            item.labels[0].value = 'Mine';
            const target = createItem();
            target.id = 'Q1';
            target.lastrevid = 100;
            wikidata.serve(target);

            const error: unknown = await upload(item, { ...options, ...conflictOptions })
                .catch((error_: unknown) => error_);

            expect(error).toBeInstanceOf(APIError);
            expect(error).toMatchObject({ apiCode: 'unresolved-redirect' });
            expect(String(error)).toContain('Q42 now redirects to Q1');
            expect(wikidata.uploads).toHaveLength(0);
        }
    );

    it.each([
        ['the latest item is another one', () => {
            const other = createItem();
            other.id = 'Q1';
            return [item, other];
        }],
        ['the ID was changed after fetching', () => {
            item.id = 'Q1';
            const other = createItem();
            other.id = 'Q1';
            return [item, other];
        }],
        ['the item is new', () => [Item.fromNothing(), createItem()]],
        ['both are new', () => [Item.fromNothing(), Item.fromNothing()]]
    ])('are rejected when %s', (_name, createItems) => {
        const [mine, latest] = createItems();

        expect(() => checkForConflicts(mine, latest)).toThrow(TypeError);
    });
});

/**
 * Stores a value as text and reads it again.
 *
 * @param value The value.
 * @returns What was read.
 * @example
 *     const restored = throughJSON(item.toSaved());
 */
function throughJSON(value: unknown): unknown {
    const text = JSON.stringify(value);
    return JSON.parse(text);
}

describe('saving an edit', () => {
    it('restores the item, its original and the choices from JSON', async () => {
        getStatement(item, firstId).rank = 'preferred';
        item.labels = [];
        wikidata.editBySomeoneElse((theirs) => {
            getStatement(theirs, firstId).rank = 'deprecated';
            theirs.labels.push(Label.fromString('de', 'Theirs'));
        });
        const [conflict] = await uploadWithConflicts();
        conflict.useMine();

        const restored = Item.fromSaved(throughJSON(item.toSaved()) as SavedItem);

        expect(restored.toJSON()).toStrictEqual(item.toJSON());
        const data = await uploadSuccessfully(restored);
        expect(data.claims.P31[0]).toMatchObject({ rank: 'preferred' });
        expect(data.labels).toStrictEqual({ en: { language: 'en', value: '' } });
    });

    it('does not share anything with the item', () => {
        const saved = item.toSaved();
        const copy = item.toSaved();
        if (saved.original?.labels.en) saved.original.labels.en.value = 'Changed';

        expect(item.toSaved()).toStrictEqual(copy);
        const restored = Item.fromSaved(copy);
        restored.labels[0].value = 'Changed';
        expect(item.labels[0].value).toBe('Douglas Adams');
        expect(copy.item.labels.en.value).toBe('Douglas Adams');
    });

    it('saves an item without an original', () => {
        const saved = createItem().toSaved();

        expect(saved).not.toHaveProperty('original');
        expect(Item.fromSaved(saved).toSaved()).toStrictEqual(saved);
    });

    it('rejects something else', () => {
        expect(() => Item.fromSaved(throughJSON(item) as SavedItem)).toThrow();
    });

    it('does not show the original in the item itself', () => {
        expect(item).toStrictEqual(new Item(item.toJSON()));
        expect(Object.keys(item)).toStrictEqual(Object.keys(new Item(item.toJSON())));
    });
});

it('keeps working when a framework wraps the item in a proxy', async () => {
    const wrapped = new Proxy(item, {});
    wrapped.labels[0].value = 'Mine';
    wikidata.editBySomeoneElse((theirs) => { theirs.labels[0].value = 'Theirs'; });

    const [conflict] = await uploadWithConflicts(wrapped);
    conflict.useMine();

    const data = await uploadSuccessfully(wrapped);
    expect(data.labels.en.value).toBe('Mine');
});
