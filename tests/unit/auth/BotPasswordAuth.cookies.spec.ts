import BotPasswordAuth from '../../../src/auth/BotPasswordAuth';

describe('BotPasswordAuth cookies', () => {
    const api = 'https://wiki.example.org/w/api.php';
    let auth: BotPasswordAuth;

    beforeEach(() => {
        auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'test-password',
            userAgent: 'TestBot/1.0'
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    /**
     * @param url The request URL.
     * @param cookies The Set-Cookie headers returned by the simulated server.
     * @returns The Cookie header sent before the response is processed.
     * @example await request(api, 'session=abc; Path=/');
     */
    async function request(url: string, ...cookies: string[]) {
        const response = await auth.getAxiosInstance().get(url, {
            adapter: (config) => Promise.resolve({
                config,
                status: 200,
                statusText: 'OK',
                data: {},
                headers: cookies.length === 1 ? { 'Set-Cookie': cookies[0] } : { 'set-cookie': cookies }
            })
        });
        return response.config.headers.get('Cookie');
    }

    it('sends only the latest value when the same cookies are set on every response', async () => {
        const headers = [];
        for (let index = 0; index < 5; index++) {
            headers.push(await request(api, `cpPosIndex=${index}; Path=/`, 'UseDC=west; Path=/'));
        }

        expect(headers).toEqual([
            undefined,
            'cpPosIndex=0; UseDC=west',
            'cpPosIndex=1; UseDC=west',
            'cpPosIndex=2; UseDC=west',
            'cpPosIndex=3; UseDC=west'
        ]);
    });

    it('accepts a single Set-Cookie header from a custom adapter', async () => {
        await request(api, 'session=abc; Path=/');
        expect(await request(api)).toBe('session=abc');
    });

    it('keeps cookies for a client that is used with a base URL', async () => {
        auth.getAxiosInstance().defaults.baseURL = 'https://wiki.example.org';
        await request('/w/api.php', 'session=abc; Path=/');
        expect(await request('/w/api.php')).toBe('session=abc');
        expect(await request(api)).toBe('session=abc');
    });

    it('stops sending deleted and expired cookies without clearing the rest', async () => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
        await request(api, 'session=a', 'route=b', 'token=c; Max-Age=10', 'keep=d');
        await request(api, 'session=; Max-Age=0', 'route=; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
        // Reading a cookie must not restart its lifetime.
        vi.setSystemTime(new Date('2026-01-01T00:00:08Z'));
        expect(await request(api)).toBe('token=c; keep=d');

        vi.setSystemTime(new Date('2026-01-01T00:00:11Z'));
        expect(await request(api)).toBe('keep=d');
    });

    it('keeps same-name cookies scoped to their paths and the original site until cleared', async () => {
        await request(api, 'id=wide; Domain=example.org; Path=/', 'id=local; Path=/w', 'bad=x; Domain=other.org', 'malformed');
        expect(await request(api)).toBe('id=local; id=wide');
        expect(await request('https://wiki.example.org/other')).toBe('id=wide');
        expect(await request('https://other.example.org/w/api.php')).toBeUndefined();

        auth.clearCache();
        expect(await request(api)).toBeUndefined();
    });
});
