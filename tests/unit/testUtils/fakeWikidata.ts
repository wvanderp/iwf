import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { Item, requestItem } from '../../../src';
import { ItemJSON } from '../../../src/Item';
import { UploadFormat } from '../../../src/types/uploadFormat';

const userAgent = 'IwfTests/1.0';

/** An upload as Wikidata receives it. */
export interface ReceivedUpload {
    data: UploadFormat;
    baserevid: string | null;
}

/**
 * Stands in for the network: it serves one item and records what is uploaded to it.
 * It does not apply uploads, because that would only test a copy of Wikibase's rules.
 */
export default class FakeWikidata {
    private readonly http = new MockAdapter(axios);

    private current: ItemJSON;

    /** The API error codes to answer the next uploads with, in order. */
    readonly errors: string[] = [];

    /** Called whenever an upload arrives, to change the item at the worst moment. */
    onUpload: () => void = () => {};

    /**
     * @param item The item on the server, at revision 100.
     * @returns The stand-in.
     * @example
     *     const wikidata = new FakeWikidata(item);
     */
    constructor(item: Item) {
        this.current = { ...item.toJSON(), lastrevid: 100 };
        this.http.onGet().reply(() => [200, { entities: { [String(this.current.id)]: this.current } }]);
        this.http.onPost().reply(() => {
            this.onUpload();
            const code = this.errors.shift();
            return [200, code ? { error: { code } } : { success: 1, entity: this.current }];
        });
    }

    /**
     * Fetches the item through the library, like an app does.
     *
     * @returns The item.
     * @example
     *     const item = await wikidata.request();
     */
    request(): Promise<Item> {
        return requestItem(String(this.current.id), { userAgent });
    }

    /**
     * Lets someone else edit the item, which gives it a new revision.
     *
     * @param edit Changes the item.
     * @example
     *     wikidata.editBySomeoneElse((item) => { item.labels = []; });
     */
    editBySomeoneElse(edit: (item: Item) => void): void {
        const item = new Item(this.current);
        edit(item);
        this.current = { ...item.toJSON(), lastrevid: Number(this.current.lastrevid) + 1 };
    }

    /**
     * Serves this version from now on, for example an outdated one.
     *
     * @param item The item to serve.
     * @example
     *     wikidata.serve(outdated);
     */
    serve(item: Item): void {
        this.current = item.toJSON();
    }

    /** @returns The number of times the item was fetched. */
    get requestCount(): number {
        return this.http.history.get.length;
    }

    /** @returns The uploads that were received, in order. */
    get uploads(): ReceivedUpload[] {
        return this.http.history.post.map((request) => {
            const body = new URLSearchParams(request.data as string);
            return {
                data: JSON.parse(String(body.get('data'))) as UploadFormat,
                baserevid: body.get('baserevid')
            };
        });
    }

    /**
     * Gives the network back.
     *
     * @example
     *     afterEach(() => wikidata.restore());
     */
    restore(): void {
        this.http.restore();
    }
}
