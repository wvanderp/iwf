import axios, { AxiosError } from 'axios';
import MockAdapter from 'axios-mock-adapter';

import { Item, NetworkError, OAuthAuth, upload } from '../../../../src';
import type { AuthProvider } from '../../../../src';

const userAgent = 'browser-tests/1.0';
const appURL = 'https://editor.example/callback?code=test-code&state=test-state';
const tokenURL = 'https://meta.wikimedia.org/w/rest.php/oauth2/access_token';
const saved = { success: 1, entity: { type: 'item', id: 'Q42' } };

/**
 * Creates a provider that sends requests through the caller's own server.
 *
 * @returns The provider.
 * @example
 *     const auth = createProxyAuth();
 */
function createProxyAuth(): AuthProvider {
    return {
        getCsrfToken: () => Promise.resolve('csrf-token'),
        getAxiosInstance: () => axios,
        getUserAgent: () => userAgent
    };
}

describe('uploading from a browser', () => {
    let http: MockAdapter;

    beforeEach(() => {
        http = new MockAdapter(axios);
        const storage = new Map([['iwf_oauth_state', 'test-state'], ['iwf_oauth_verifier', 'test-verifier']]);
        vi.stubGlobal('window', globalThis);
        vi.stubGlobal('location', { href: appURL });
        vi.stubGlobal('sessionStorage', {
            getItem: (key: string) => storage.get(key),
            removeItem: (key: string) => storage.delete(key)
        });
    });

    afterEach(() => {
        http.restore();
        vi.unstubAllGlobals();
    });

    it('throws before sending anything when the origin is missing', async () => {
        const getCsrfToken = vi.fn();
        const auth = { ...createProxyAuth(), getCsrfToken };
        const existing = new Item({ type: 'item', id: 'Q42' });

        await expect(upload(existing, { summary: 'Edit', auth })).rejects.toThrow('origin');
        await expect(upload(existing, { summary: 'Edit', anonymous: true, userAgent })).rejects.toThrow(TypeError);

        expect(getCsrfToken).not.toHaveBeenCalled();
        expect(http.history).toHaveLength(0);
    });

    it('uploads to Wikidata with an origin, without printing', async () => {
        const warn = vi.spyOn(console, 'warn');
        http.onPost().reply(200, saved);

        await upload(Item.fromNothing(), { summary: 'Edit', auth: createProxyAuth(), origin: 'https://editor.example' });
        await upload(Item.fromNothing(), { summary: 'Edit', anonymous: true, userAgent, origin: '*' });

        const urls = http.history.post.map(({ url }) => new URL(String(url)));
        expect(urls.map((url) => url.searchParams.get('origin'))).toStrictEqual(['https://editor.example', '*']);
        expect(warn).not.toHaveBeenCalled();
    });

    it('mentions CORS when the browser blocks the upload', async () => {
        http.onPost().reply(() => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK')));

        const error: unknown = await upload(Item.fromNothing(), { summary: 'Edit', anonymous: true, userAgent, origin: '*' })
            .catch((error_: unknown) => error_);

        expect(error).toBeInstanceOf(NetworkError);
        expect(error).toHaveProperty('message', expect.stringContaining('CORS'));
    });

    // Wikidata only allows a signed-in request from another site with `crossorigin`, and refuses it with both
    it.each([undefined, 'https://editor.example'])('uploads with OAuthAuth when the origin is %s', async (origin) => {
        const auth = new OAuthAuth({ clientId: 'client', redirectUri: 'https://editor.example/callback', userAgent });
        http.onPost(tokenURL).reply(200, { access_token: 'access-token', expires_in: 3600 });
        http.onGet().reply(200, { query: { tokens: { csrftoken: 'csrf-token' } } });
        http.onPost().reply(200, saved);
        await auth.handleCallback();

        await expect(upload(Item.fromNothing(), { summary: 'Edit', auth, origin }))
            .resolves.toMatchObject({ status: 'uploaded' });

        const request = http.history.post[1];
        const url = new URL(axios.getUri(request));
        expect(url.searchParams.get('action')).toBe('wbeditentity');
        expect(url.searchParams.get('crossorigin')).toBe('');
        expect(url.searchParams.has('origin')).toBe(false);
        expect(request.headers?.Authorization).toBe('Bearer access-token');
    });
});
