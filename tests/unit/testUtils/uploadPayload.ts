import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { Item, upload } from '../../../src';
import { UploadFormat } from '../../../src/types/uploadFormat';

/**
 * Uploads an edited item through the public API and returns the payload Wikidata would receive.
 * Only the network is replaced: the server returns the original item and accepts the edit.
 * The edit starts from that original, as if the item was fetched before it was edited.
 *
 * @param original The item as it is stored on the server.
 * @param edited The item to upload.
 * @returns The value of the `data` parameter sent to wbeditentity.
 * @example
 *     const payload = await uploadPayload(original, edited);
 */
export default async function uploadPayload(original: Item, edited: Item): Promise<UploadFormat> {
    const server = new MockAdapter(axios);
    try {
        server.onGet().reply(200, { entities: { [String(original.id)]: original.toJSON() } });
        server.onPost().reply(200, { success: 1, entity: original.toJSON() });

        const item = Item.fromSaved({ version: 1, item: edited.toJSON(), original: original.toJSON(), choices: [] });
        await upload(item, { anonymous: true, summary: 'Test edit', userAgent: 'IwfTests/1.0' });

        const body = new URLSearchParams(server.history.post[0].data as string);
        return JSON.parse(String(body.get('data'))) as UploadFormat;
    } finally {
        server.restore();
    }
}
