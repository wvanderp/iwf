import { inspect } from 'node:util';
import axios, { AxiosError } from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
    APIError, AuthExpiredError, BearerTokenAuth, BotPasswordAuth, Item, IWFError, NetworkError, NotLoggedInError,
    OAuthAuth, PermissionDeniedError, RateLimitedError, upload
} from '../../../src';
import type { AuthProvider } from '../../../src';

const site = 'https://www.wikidata.org';
const userAgent = 'auth-tests/1.0';
const secret = 'private-credential';
const tokenURL = 'https://meta.wikimedia.org/w/rest.php/oauth2/access_token';
const tokens = { access_token: secret, refresh_token: secret, expires_in: 3600 };

/**
 * Runs something that must fail.
 *
 * @param run What to run.
 * @returns The error.
 * @example
 *     const error = await catchError(() => auth.getCsrfToken(site));
 */
async function catchError(run: () => Promise<unknown>): Promise<unknown> {
    try {
        await run();
    } catch (error) {
        return error;
    }
    throw new Error('Expected an error.');
}

describe.each([
    ['BearerTokenAuth', (agent: string) => new BearerTokenAuth({ accessToken: secret, userAgent: agent })],
    ['BotPasswordAuth', (agent: string) => new BotPasswordAuth({ username: 'A@B', password: secret, userAgent: agent })],
    ['OAuthAuth', (agent: string) => new OAuthAuth({ clientId: 'c', redirectUri: 'https://a.example', userAgent: agent })]
])('%s', (_name, create) => {
    it.each(['', '  '])('requires a user agent: "%s"', (agent) => {
        expect(() => create(agent)).toThrow('userAgent');
    });

    it('returns the configured user agent', () => {
        expect(create(userAgent).getUserAgent()).toBe(userAgent);
    });
});

describe('BotPasswordAuth errors', () => {
    let auth: BotPasswordAuth;
    let http: MockAdapter;

    beforeEach(() => {
        auth = new BotPasswordAuth({ username: 'Test@Bot', password: secret, userAgent });
        http = new MockAdapter(auth.getAxiosInstance());
    });

    it.each([
        [401, NotLoggedInError], [403, PermissionDeniedError], [429, RateLimitedError], [500, NetworkError]
    ])('throws an iwf error without credentials for HTTP %i', async (status, ErrorType) => {
        http.onGet().replyOnce(200, { query: { tokens: { logintoken: secret } } });
        http.onPost().reply(status, secret);

        const error = await catchError(() => auth.getCsrfToken(site));

        expect(error).toBeInstanceOf(ErrorType);
        expect(inspect(error, { depth: 10 })).not.toContain(secret);
    });

    it('throws iwf errors for each request of the login', async () => {
        http.onGet().networkErrorOnce()
            .onGet().replyOnce(200, { query: { tokens: { logintoken: secret } } })
            .onGet().networkError();
        http.onPost().reply(200, { login: { result: 'Success' } });

        await expect(auth.getCsrfToken(site)).rejects.toThrow(NetworkError);
        await expect(auth.getCsrfToken(site)).rejects.toThrow(NetworkError);
        expect(http.history.get).toHaveLength(3);
    });

    it('maps API errors and invalid responses', async () => {
        http.onGet().replyOnce(200, { error: { code: 'ratelimited', info: secret } })
            .onGet().replyOnce(200, '<html></html>')
            .onGet().reply(200, { query: { tokens: { logintoken: secret } } });
        http.onPost().replyOnce(200, { error: { code: 'readonly' } }).onPost().reply(200, '<html></html>');

        await expect(auth.getCsrfToken(site)).rejects.toThrow(RateLimitedError);
        await expect(auth.getCsrfToken(site)).rejects.toThrow(NotLoggedInError);
        await expect(auth.getCsrfToken(site)).rejects.toThrow(PermissionDeniedError);
        await expect(auth.getCsrfToken(site)).rejects.toThrow(APIError);
    });

    it('maps API errors of the CSRF token', async () => {
        http.onGet().replyOnce(200, { query: { tokens: { logintoken: secret } } })
            .onGet().reply(200, { error: { code: 'ratelimited' } }, { 'retry-after': '30' });
        http.onPost().reply(200, { login: { result: 'Success' } });

        const error = await catchError(() => auth.getCsrfToken(site));

        expect(error).toBeInstanceOf(RateLimitedError);
        expect(error).toHaveProperty('retryAfter', 30);
    });
});

describe('OAuthAuth user agent', () => {
    it('identifies the application in every request', async () => {
        vi.stubGlobal('window', globalThis);
        vi.stubGlobal('location', { href: 'https://app.example/callback?code=code&state=state' });
        vi.stubGlobal('sessionStorage', { getItem: () => 'state', removeItem: vi.fn() });
        const http = new MockAdapter(axios);
        http.onPost(tokenURL).reply(200, { ...tokens, expires_in: 0 });
        http.onGet().reply(200, { query: { tokens: { csrftoken: 'token' } } });
        const auth = new OAuthAuth({ clientId: 'client', redirectUri: 'https://app.example/callback', userAgent });

        await auth.handleCallback();
        await auth.getCsrfToken(site);

        // The login, the refresh of the expired token and the CSRF token
        const requests = [...http.history.post, ...http.history.get];
        expect(requests.map(({ headers }) => headers?.['User-Agent'] as unknown)).toEqual([userAgent, userAgent, userAgent]);
        expect(auth.getAxiosInstance().defaults.headers['User-Agent']).toBe(userAgent);
        http.restore();
        vi.unstubAllGlobals();
    });
});

describe('OAuthAuth errors', () => {
    let auth: OAuthAuth;
    let http: MockAdapter;

    beforeEach(() => {
        auth = new OAuthAuth({ clientId: 'client', redirectUri: 'https://app.example/callback', userAgent });
        http = new MockAdapter(axios);
        const storage = new Map([['iwf_oauth_state', 'state'], ['iwf_oauth_verifier', secret]]);
        vi.stubGlobal('window', globalThis);
        vi.stubGlobal('location', { href: 'https://app.example/callback?code=code&state=state' });
        vi.stubGlobal('sessionStorage', {
            getItem: (key: string) => storage.get(key),
            removeItem: (key: string) => storage.delete(key)
        });
    });

    afterEach(() => {
        http.restore();
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it.each([
        [400, { error: 'invalid_grant', message: secret }, NotLoggedInError],
        [401, secret, NotLoggedInError],
        [403, secret, PermissionDeniedError],
        [500, secret, NetworkError],
        [200, '<html></html>', APIError],
        [200, { access_token: secret }, APIError]
    ])('throws an iwf error without credentials when the login gets HTTP %i', async (status, data, ErrorType) => {
        http.onPost(tokenURL).reply(status, data);

        const error = await catchError(() => auth.handleCallback());

        expect(error).toBeInstanceOf(ErrorType);
        expect(inspect(error, { depth: 10 })).not.toContain(secret);
        expect(auth.isAuthenticated).toBe(false);
    });

    it('asks to log in again when the refresh token is rejected', async () => {
        vi.useFakeTimers();
        http.onPost(tokenURL).replyOnce(200, tokens).onPost(tokenURL).reply(400, { error: 'invalid_grant' });
        await auth.handleCallback();
        vi.advanceTimersByTime(3600 * 1000);

        await expect(auth.getValidAccessToken()).rejects.toThrow(AuthExpiredError);
        await expect(auth.getValidAccessToken()).rejects.toThrow(NotLoggedInError);
    });

    it('stays logged in when refreshing fails for another reason', async () => {
        vi.useFakeTimers();
        http.onPost(tokenURL).replyOnce(200, tokens)
            .onPost(tokenURL).networkErrorOnce()
            .onPost(tokenURL).reply(200, { ...tokens, access_token: 'new' });
        await auth.handleCallback();
        vi.advanceTimersByTime(3600 * 1000);

        await expect(auth.getValidAccessToken()).rejects.toThrow(NetworkError);
        await expect(auth.getValidAccessToken()).resolves.toBe('new');
    });

    it.each([
        [500, secret, NetworkError],
        [200, { error: { code: 'mwoauth-invalid-authorization', info: secret } }, AuthExpiredError],
        [200, { error: { code: 'ratelimited' } }, RateLimitedError],
        [200, '<html></html>', NotLoggedInError]
    ])('throws an iwf error when the CSRF token request gets HTTP %i and %j', async (status, data, ErrorType) => {
        http.onPost(tokenURL).reply(200, tokens);
        http.onGet().reply(status, data);
        await auth.handleCallback();

        const error = await catchError(() => auth.getCsrfToken(site));

        expect(error).toBeInstanceOf(ErrorType);
        expect(inspect(error, { depth: 10 })).not.toContain(secret);
    });
});

describe('upload errors', () => {
    let http: MockAdapter;

    beforeEach(() => {
        http = new MockAdapter(axios);
    });

    afterEach(() => {
        http.restore();
    });

    it('requires a user agent for an anonymous upload before sending anything', async () => {
        for (const agent of [undefined, '', ' ']) {
            const options = { summary: 'Edit', anonymous: true, userAgent: agent } as const;
            // @ts-expect-error JavaScript callers can leave out the user agent
            await expect(upload(Item.fromNothing(), options)).rejects.toThrow('userAgent');
        }
        expect(http.history).toHaveLength(0);
    });

    it('requires a user agent from a custom provider', async () => {
        const auth = {
            getCsrfToken: vi.fn(), getAxiosInstance: () => axios, getUserAgent: () => ''
        } satisfies AuthProvider;

        await expect(upload(Item.fromNothing(), { summary: 'Edit', auth })).rejects.toThrow('userAgent');
        expect(auth.getCsrfToken).not.toHaveBeenCalled();
    });

    it.each([[403, PermissionDeniedError], [429, RateLimitedError], [502, NetworkError], [413, APIError]])(
        'throws an iwf error without the edit when it gets HTTP %i', async (status, ErrorType) => {
            http.onPost().reply(status, secret);

            const error = await catchError(() => upload(
                Item.fromNothing(), { summary: secret, anonymous: true, userAgent }
            ));

            expect(error).toBeInstanceOf(ErrorType);
            expect(inspect(error, { depth: 10 })).not.toContain(secret);
        }
    );

    it('says that the item was saved when only the response is not supported', async () => {
        http.onPost().reply(200, { success: 1, entity: { type: 'item', id: 'Q42', lastrevid: secret } });

        const error = await catchError(() => upload(Item.fromNothing(), { summary: 'Edit', anonymous: true, userAgent }));

        expect(error).toBeInstanceOf(APIError);
        expect(error).toHaveProperty('message', expect.stringContaining('was saved'));
        expect(inspect(error, { depth: 10 })).not.toContain(secret);
    });

    it('maps Axios errors of a custom provider, and keeps its other errors', async () => {
        const own = new Error('Our server is closed.');
        const auth: AuthProvider = {
            getCsrfToken: vi.fn()
                .mockRejectedValueOnce(new AxiosError(secret, 'ECONNREFUSED'))
                .mockRejectedValueOnce(own),
            getAxiosInstance: () => axios,
            getUserAgent: () => userAgent
        };

        const error = await catchError(() => upload(Item.fromNothing(), { summary: 'Edit', auth }));
        expect(error).toBeInstanceOf(IWFError);
        expect(error).toMatchObject({ code: 'NETWORK_ERROR', details: { networkCode: 'ECONNREFUSED' } });
        expect(inspect(error, { depth: 10 })).not.toContain(secret);

        await expect(upload(Item.fromNothing(), { summary: 'Edit', auth })).rejects.toBe(own);
    });
});

it.each([[401, AuthExpiredError], [403, PermissionDeniedError]])(
    'keeps the status when a bearer token gets HTTP %i', async (status, ErrorType) => {
        const auth = new BearerTokenAuth({ accessToken: secret, userAgent });
        new MockAdapter(auth.getAxiosInstance()).onGet().reply(status, secret);

        const error = await catchError(() => auth.getCsrfToken(site));

        expect(error).toBeInstanceOf(ErrorType);
        expect(error).toMatchObject({ details: { status } });
    }
);

it('maps other HTTP errors of a bearer token too', async () => {
    const auth = new BearerTokenAuth({ accessToken: secret, userAgent });
    const http = new MockAdapter(auth.getAxiosInstance());
    http.onGet().replyOnce(429, secret, { 'retry-after': '60' }).onGet().reply(404, secret);

    await expect(auth.getCsrfToken(site)).rejects.toMatchObject({ code: 'RATE_LIMITED', retryAfter: 60 });
    const error = await catchError(() => auth.getCsrfToken(site));

    expect(error).toBeInstanceOf(APIError);
    expect(inspect(error, { depth: 10 })).not.toContain(secret);
});
