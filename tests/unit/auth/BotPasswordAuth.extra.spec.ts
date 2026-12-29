import BotPasswordAuth from '../../../src/auth/BotPasswordAuth';

type AxiosInstanceWithHandlers = ReturnType<BotPasswordAuth['getAxiosInstance']> & {
    interceptors: {
        response: {
            handlers: Array<{
                fulfilled: (response: {
                    headers: { 'set-cookie'?: string[] };
                    config: { url: string };
                }) => unknown;
            }>;
        };
        request: {
            handlers: Array<{
                fulfilled: (config: { url: string; headers: Record<string, string> }) =>
                    | Promise<{ url: string; headers: Record<string, string> }>
                    | { url: string; headers: Record<string, string> };
            }>;
        };
    };
};

describe('BotPasswordAuth extra coverage', () => {
    it('stores cookies from responses and reuses them on later requests', async () => {
        const auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'botpassword123',
            userAgent: 'TestBot/1.0'
        });

        const instance = auth.getAxiosInstance() as unknown as AxiosInstanceWithHandlers;
        const responseHandler = instance.interceptors.response.handlers[0].fulfilled;
        const requestHandler = instance.interceptors.request.handlers[0].fulfilled;

        await responseHandler({
            headers: {
                'set-cookie': ['session=abc; Path=/', 'csrftoken=def; Path=/']
            },
            config: {
                url: 'https://en.wikipedia.org/w/api.php'
            }
        });

        const config = await requestHandler({
            url: 'https://en.wikipedia.org/w/api.php',
            headers: {}
        });

        expect(config.headers.Cookie).toBe('session=abc; csrftoken=def');
    });

    it('replaces cookies with the same name instead of accumulating duplicates', async () => {
        const auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'botpassword123',
            userAgent: 'TestBot/1.0'
        });

        const instance = auth.getAxiosInstance() as unknown as AxiosInstanceWithHandlers;
        const responseHandler = instance.interceptors.response.handlers[0].fulfilled;
        const requestHandler = instance.interceptors.request.handlers[0].fulfilled;
        const url = 'https://www.wikidata.org/w/api.php';

        for (let step = 1; step <= 5; step += 1) {
            await responseHandler({
                headers: {
                    'set-cookie': [
                        `cpPosIndex=${step}; Path=/; HttpOnly`,
                        'UseDC=codfw; Path=/; Secure; SameSite=Lax'
                    ]
                },
                config: { url }
            });

            const config = await requestHandler({ url, headers: {} });
            expect(config.headers.Cookie).toBe(`cpPosIndex=${step}; UseDC=codfw`);
        }
    });

    it('drops cookies deleted via Max-Age or Expires and prunes expired cookies', async () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));

            const auth = new BotPasswordAuth({
                username: 'TestUser@BotName',
                password: 'botpassword123',
                userAgent: 'TestBot/1.0'
            });

            const instance = auth.getAxiosInstance() as unknown as AxiosInstanceWithHandlers;
            const responseHandler = instance.interceptors.response.handlers[0].fulfilled;
            const requestHandler = instance.interceptors.request.handlers[0].fulfilled;
            const url = 'https://www.wikidata.org/w/api.php';

            await responseHandler({
                headers: {
                    'set-cookie': [
                        'shortLived=1; Max-Age=10; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/',
                        'dateBound=2; Expires=Thu, 01 Jan 2026 00:01:00 GMT; Path=/',
                        'invalidAttr=3; Max-Age=notanumber; Expires=not-a-date; Path=relative; Domain='
                    ]
                },
                config: { url }
            });

            const initial = await requestHandler({ url, headers: {} });
            expect(initial.headers.Cookie).toBe('shortLived=1; dateBound=2; invalidAttr=3');

            // Max-Age=0 deletes an existing cookie immediately
            await responseHandler({
                headers: {
                    'set-cookie': ['dateBound=deleted; Max-Age=0; Path=/']
                },
                config: { url }
            });

            const afterDelete = await requestHandler({ url, headers: {} });
            expect(afterDelete.headers.Cookie).toBe('shortLived=1; invalidAttr=3');

            // Past Expires deletes immediately too
            await responseHandler({
                headers: {
                    'set-cookie': ['invalidAttr=gone; Expires=Thu, 01 Jan 1970 00:00:00 GMT']
                },
                config: { url }
            });

            const afterPastExpires = await requestHandler({ url, headers: {} });
            expect(afterPastExpires.headers.Cookie).toBe('shortLived=1');

            // Advancing time past Max-Age prunes shortLived on next request
            vi.advanceTimersByTime(11_000);
            const afterExpiry = await requestHandler({ url, headers: {} });
            expect(afterExpiry.headers.Cookie).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });

    it('respects Domain and Path matching and ignores malformed or foreign-domain cookies', async () => {
        const auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'botpassword123',
            userAgent: 'TestBot/1.0'
        });

        const instance = auth.getAxiosInstance() as unknown as AxiosInstanceWithHandlers;
        const responseHandler = instance.interceptors.response.handlers[0].fulfilled;
        const requestHandler = instance.interceptors.request.handlers[0].fulfilled;

        await responseHandler({
            headers: {
                'set-cookie': [
                    'shared=yes; Domain=.wikipedia.org; Path=/w',
                    'hostOnly=en; Path=/w/api.php',
                    'rootDefault=root',
                    'foreign=nope; Domain=example.org; Path=/',
                    'emptyDomain=nope; Domain=...',
                    'malformed-no-equals',
                    '   =emptyName'
                ]
            },
            config: { url: 'https://en.wikipedia.org/api.php' }
        });

        // Exact match on /w/api.php on en.wikipedia.org
        const enApi = await requestHandler({
            url: 'https://en.wikipedia.org/w/api.php',
            headers: {}
        });
        expect(enApi.headers.Cookie).toBe('shared=yes; hostOnly=en; rootDefault=root');

        // Subdomain match on /w on www.wikipedia.org (hostOnly and rootDefault excluded)
        const wwwW = await requestHandler({
            url: 'https://www.wikipedia.org/w',
            headers: {}
        });
        expect(wwwW.headers.Cookie).toBe('shared=yes');

        // Exact parent domain match wikipedia.org on /w/index.php
        const apexW = await requestHandler({
            url: 'https://wikipedia.org/w/index.php',
            headers: {}
        });
        expect(apexW.headers.Cookie).toBe('shared=yes');

        // Path boundary check: /wiki must NOT match Path=/w; /other must NOT match /w/api.php
        const enWiki = await requestHandler({
            url: 'https://en.wikipedia.org/wiki/Main_Page',
            headers: {}
        });
        expect(enWiki.headers.Cookie).toBe('rootDefault=root');

        // Unrelated domain receives no cookies
        const foreign = await requestHandler({
            url: 'https://www.wikidata.org/w/api.php',
            headers: {}
        });
        expect(foreign.headers.Cookie).toBeUndefined();
    });

    it('falls back to an empty URL string inside both interceptor paths', () => {
        const auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'botpassword123',
            userAgent: 'TestBot/1.0'
        });

        const instance = auth.getAxiosInstance() as unknown as AxiosInstanceWithHandlers;
        const responseHandler = instance.interceptors.response.handlers[0].fulfilled;
        const requestHandler = instance.interceptors.request.handlers[0].fulfilled;

        expect(() => responseHandler({
            headers: {
                'set-cookie': ['session=abc; Path=/']
            },
            config: {
                url: undefined as unknown as string
            }
        })).toThrow();

        expect(() => requestHandler({
            url: undefined as unknown as string,
            headers: {}
        })).toThrow();
    });

    it('returns the configured user agent', () => {
        const auth = new BotPasswordAuth({
            username: 'TestUser@BotName',
            password: 'botpassword123',
            userAgent: 'TestBot/2.0'
        });

        expect(auth.getUserAgent()).toBe('TestBot/2.0');
    });
});
