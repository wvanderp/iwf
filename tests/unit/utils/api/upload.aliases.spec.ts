import { Alias, Item } from '../../../../src';
import uploadPayload from '../../testUtils/uploadPayload';

/**
 * Creates an item with English aliases.
 *
 * @param values The values of the aliases.
 * @returns The item.
 * @example
 *     const item = createItem('a', 'b');
 */
function createItem(...values: string[]): Item {
    const item = Item.fromNothing();
    item.id = 'Q42';
    item.aliases = values.map((value) => Alias.fromString('en', value));
    return item;
}

/**
 * Summarizes the alias changes between two items.
 *
 * @param original The original item.
 * @param edited The edited item.
 * @returns The action and the old and new value of each change.
 * @example
 *     summarizeDiff(createItem('a'), createItem()); // [['remove', { language: 'en', value: 'a' }, undefined]]
 */
function summarizeDiff(original: Item, edited: Item): unknown[] {
    return original.diff(edited).map((change) => [change.action, change.old, change.new]);
}

const a = { language: 'en', value: 'a' };
const b = { language: 'en', value: 'b' };
const c = { language: 'en', value: 'c' };
const d = { language: 'en', value: 'd' };

describe('editing several aliases in one language', () => {
    const original = createItem('a', 'b', 'c');

    it('removes every alias when none remain', async () => {
        const edited = createItem();

        expect(summarizeDiff(original, edited)).toStrictEqual([
            ['remove', a, undefined], ['remove', b, undefined], ['remove', c, undefined]
        ]);
        // Without plain entries Wikibase does not replace the list, so each alias needs a removal
        const payload = await uploadPayload(original, edited);
        expect(payload.aliases).toStrictEqual({
            en: [{ ...a, remove: '' }, { ...b, remove: '' }, { ...c, remove: '' }]
        });
    });

    it('reports one addition when an alias is added', async () => {
        const edited = createItem('a', 'b', 'c', 'd');

        expect(summarizeDiff(original, edited)).toStrictEqual([['add', undefined, d]]);
        const payload = await uploadPayload(original, edited);
        expect(payload.aliases).toStrictEqual({ en: [a, b, c, d] });
    });

    it('reports one removal and sends the complete remaining list when an alias is removed', async () => {
        const edited = createItem('a', 'c');

        expect(summarizeDiff(original, edited)).toStrictEqual([['remove', b, undefined]]);
        // Wikibase replaces the whole list with these plain entries, which removes b
        const payload = await uploadPayload(original, edited);
        expect(payload.aliases).toStrictEqual({ en: [a, c] });
    });

    it('reports a rename as an addition and a removal', async () => {
        const edited = createItem('a', 'd', 'c');

        expect(summarizeDiff(original, edited)).toStrictEqual([['add', undefined, d], ['remove', b, undefined]]);
        const payload = await uploadPayload(original, edited);
        expect(payload.aliases).toStrictEqual({ en: [a, d, c] });
    });

    it('handles languages independently', async () => {
        const withDutch = createItem('a', 'b');
        withDutch.aliases.push(Alias.fromString('nl', 'a'));
        const edited = createItem('a');

        const payload = await uploadPayload(withDutch, edited);

        expect(payload.aliases).toStrictEqual({ en: [a], nl: [{ language: 'nl', value: 'a', remove: '' }] });
    });

    it('reports and removes a repeated alias once', async () => {
        expect(summarizeDiff(createItem('a', 'a'), createItem('b', 'b')))
            .toStrictEqual([['add', undefined, b], ['remove', a, undefined]]);

        const payload = await uploadPayload(createItem('a', 'a'), createItem());
        expect(payload.aliases).toStrictEqual({ en: [{ ...a, remove: '' }] });
    });
});
