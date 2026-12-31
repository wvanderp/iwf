import {
    Item, Snak, Statement, StringSnak, WikibaseItemSnak
} from '../../../../src';
import uploadPayload from '../../testUtils/uploadPayload';

const firstId = 'Q42$11111111-1111-1111-1111-111111111111';
const secondId = 'Q42$22222222-2222-2222-2222-222222222222';

/**
 * Creates a statement, optionally one that already exists on Wikidata.
 *
 * @param snak The main snak.
 * @param id The statement ID, for a statement that already exists.
 * @returns The statement.
 * @example
 *     const statement = createStatement(snak, firstId);
 */
function createStatement(snak: Snak, id?: string): Statement {
    const statement = Statement.fromSnak(snak);
    statement.id = id;
    return statement;
}

/**
 * Creates an item with the given statements.
 *
 * @param statements The statements of the item.
 * @returns The item.
 * @example
 *     const item = createItem(statement);
 */
function createItem(...statements: Statement[]): Item {
    const item = Item.fromNothing();
    item.id = 'Q42';
    item.addStatement(statements);
    return item;
}

describe('editing existing statements', () => {
    const original = createItem(
        createStatement(WikibaseItemSnak.fromID('P31', 'Q5'), firstId),
        createStatement(WikibaseItemSnak.fromID('P31', 'Q6'), secondId)
    );

    it('sends just one addition to a property with 700 statements', async () => {
        const large = createItem(...Array.from({ length: 700 }, (_, index) => createStatement(
            WikibaseItemSnak.fromID('P527', `Q${index + 1}`),
            `Q42$11111111-1111-1111-1111-${String(index).padStart(12, '0')}`
        )));
        const edited = new Item(large.toJSON());
        const added = createStatement(WikibaseItemSnak.fromID('P527', 'Q701'));
        edited.addStatement(added);

        const payload = await uploadPayload(large, edited);
        expect(payload.claims.P527).toHaveLength(1);
        expect(payload.claims).toStrictEqual({ P527: [added.toJSON()] });
    });

    it.each<[string, (statement: Statement) => void]>([
        ['rank', (statement) => { statement.rank = 'preferred'; }],
        ['value', (statement) => { statement.mainsnak = WikibaseItemSnak.fromID('P31', 'Q7'); }],
        ['unknown value', (statement) => { statement.mainsnak.snaktype = 'somevalue'; }],
        ['qualifiers', (statement) => { statement.qualifiers.push(StringSnak.fromString('P1', 'x')); }]
    ])('reports one update and sends no removal when the %s changes', async (_name, edit) => {
        const edited = new Item(original.toJSON());
        edit(edited.statements[0]);

        expect(original.diff(edited)).toStrictEqual([{
            type: 'statement',
            action: 'update',
            parentID: 'Q42',
            old: original.statements[0].toJSON(),
            new: edited.statements[0].toJSON()
        }]);
        const payload = await uploadPayload(original, edited);
        expect(payload.claims).toStrictEqual({ P31: [edited.statements[0].toJSON()] });
    });

    it('sends a removal only for the statement that was removed', async () => {
        const edited = new Item(original.toJSON());
        edited.statements[0].rank = 'preferred';
        edited.statements.pop();

        const payload = await uploadPayload(original, edited);

        expect(payload.claims).toStrictEqual({
            P31: [edited.statements[0].toJSON(), { id: secondId, remove: '' }]
        });
    });

    it('does not depend on whether internalID was read before the edit', () => {
        const edited = new Item(original.toJSON());
        const editedAfterRead = new Item(original.toJSON());
        const { internalID } = editedAfterRead.statements[0];
        edited.statements[0].rank = 'preferred';
        editedAfterRead.statements[0].rank = 'preferred';

        // The cached ID is stale now, which must not influence the diff
        expect(editedAfterRead.statements[0].internalID).toBe(internalID);
        expect(original.diff(editedAfterRead)).toStrictEqual(original.diff(edited));
        expect(original.diff(editedAfterRead)).toHaveLength(1);
    });

    // The outcome must not depend on whether the new property comes before or after the old one
    it.each(['P1', 'P99'] as const)('replaces a statement that moves to %s', async (property) => {
        const edited = new Item(original.toJSON());
        edited.statements[0].mainsnak = WikibaseItemSnak.fromID(property, 'Q5');
        const moved = edited.statements[0].toJSON();

        expect(original.diff(edited)).toStrictEqual([
            { type: 'statement', action: 'add', parentID: 'Q42', new: moved },
            { type: 'statement', action: 'remove', parentID: 'Q42', old: original.statements[0].toJSON() }
        ]);
        // Wikibase rejects a known ID with another property, so the statement is sent as a new one
        const { id, ...movedWithoutId } = moved;
        const payload = await uploadPayload(original, edited);
        expect(payload.claims).toStrictEqual({
            P31: [{ id, remove: '' }],
            [property]: [movedWithoutId]
        });
    });

    it('does not depend on the order of the statements', () => {
        const edited = new Item(original.toJSON());
        edited.statements.reverse();

        expect(original.diff(edited)).toStrictEqual([]);
    });
});

describe('statements without an ID', () => {
    const snak = WikibaseItemSnak.fromID('P31', 'Q5');

    it('counts equal statements instead of treating them as one', () => {
        const once = createItem(createStatement(snak));
        const threeTimes = createItem(createStatement(snak), createStatement(snak), createStatement(snak));
        const change = { type: 'statement', parentID: 'Q42' };
        const statement = createStatement(snak).toJSON();

        expect(once.diff(threeTimes)).toStrictEqual([
            { ...change, action: 'add', new: statement },
            { ...change, action: 'add', new: statement }
        ]);
        expect(threeTimes.diff(once)).toStrictEqual([
            { ...change, action: 'remove', old: statement },
            { ...change, action: 'remove', old: statement }
        ]);
        expect(threeTimes.diff(new Item(threeTimes.toJSON()))).toStrictEqual([]);
    });

    it('treats an empty ID as no ID', () => {
        const item = createItem(
            createStatement(WikibaseItemSnak.fromID('P31', 'Q5'), ''),
            createStatement(WikibaseItemSnak.fromID('P31', 'Q6'), '')
        );

        expect(item.diff(new Item(item.toJSON()))).toStrictEqual([]);
    });

    it('adds a new statement next to an equal existing one', async () => {
        const original = createItem(createStatement(snak, firstId));
        const edited = new Item(original.toJSON());
        edited.addStatement(createStatement(snak));

        expect(original.diff(edited).map(({ action }) => action)).toStrictEqual(['add']);
        const payload = await uploadPayload(original, edited);
        expect(payload.claims).toStrictEqual({ P31: [edited.statements[1].toJSON()] });
    });

    it('replaces an existing statement by a new one without an ID', async () => {
        const original = createItem(createStatement(snak, firstId));
        const edited = createItem(createStatement(snak));

        expect(original.diff(edited).map(({ action }) => action)).toStrictEqual(['add', 'remove']);
        const payload = await uploadPayload(original, edited);
        expect(payload.claims).toStrictEqual({
            P31: [edited.statements[0].toJSON(), { id: firstId, remove: '' }]
        });
    });
});

describe('statements with the same ID', () => {
    it.each(['P31', 'P279'])('rejects a copy that keeps the ID and has property %s', async (property) => {
        const original = createItem(createStatement(WikibaseItemSnak.fromID('P31', 'Q5'), firstId));
        const edited = new Item(original.toJSON());
        edited.addStatement(createStatement(WikibaseItemSnak.fromID(property as 'P31', 'Q6'), firstId));

        await expect(uploadPayload(original, edited)).rejects.toThrow(
            new TypeError(`Two statements have the ID "${firstId}". Clear the ID of a copied statement.`)
        );
    });
});
