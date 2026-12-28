import { APIError, Item, Label } from '../../../../src';
import uploadPayload from '../../testUtils/uploadPayload';

/**
 * Creates an item as it was at a revision.
 *
 * @param label The English label.
 * @param lastrevid The revision, or undefined for an item that was not fetched.
 * @returns The item.
 * @example
 *     const item = createItem('Douglas Adams', 1);
 */
function createItem(label: string, lastrevid?: number): Item {
    const item = Item.fromNothing();
    item.id = 'Q42';
    item.lastrevid = lastrevid;
    item.labels.push(Label.fromString('en', label));
    return item;
}

describe('uploading an outdated item', () => {
    it('reports an edit conflict when the item changed since it was fetched', async () => {
        const error: unknown = await uploadPayload(createItem('theirs', 2), createItem('mine', 1))
            .catch((error_: unknown) => error_);

        expect(error).toBeInstanceOf(APIError);
        expect(error).toMatchObject({
            apiCode: 'editconflict',
            message: 'The item changed since it was fetched. Fetch and edit it again.'
        });
    });

    it.each([
        ['is up to date', 2],
        ['is newer than a delayed read of the server', 3],
        ['has no revision', undefined]
    ])('uploads an item that %s', async (_name, lastrevid) => {
        const payload = await uploadPayload(createItem('theirs', 2), createItem('mine', lastrevid));

        expect(payload.labels).toStrictEqual({ en: { language: 'en', value: 'mine' } });
    });
});
