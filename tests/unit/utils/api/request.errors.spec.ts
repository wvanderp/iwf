import axios, { AxiosError } from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
    APIError, IWFError, NetworkError, NotLoggedInError, PermissionDeniedError, RateLimitedError, requestItem
} from '../../../../src';

const config = { userAgent: 'request-tests/1.0' };

describe('requestItem errors', () => {
    let http: MockAdapter;

    beforeEach(() => {
        http = new MockAdapter(axios);
    });

    afterEach(() => {
        http.restore();
        vi.unstubAllGlobals();
    });

    it.each([undefined, {}, { userAgent: '' }, { userAgent: '  ' }, { userAgent: 42 }])(
        'requires a user agent before sending anything: %j', async (invalid) => {
            // @ts-expect-error JavaScript callers can leave out the user agent
            await expect(requestItem('Q42', invalid)).rejects.toThrow('userAgent');
            expect(http.history.get).toHaveLength(0);
        }
    );

    it.each([
        [400, APIError],
        [401, NotLoggedInError],
        [403, PermissionDeniedError],
        [404, APIError],
        [429, RateLimitedError],
        [500, NetworkError],
        [503, NetworkError]
    ])('throws an iwf error for HTTP %i', async (status, ErrorType) => {
        http.onGet().reply(status, 'private response');

        const error: unknown = await requestItem('Q42', config).catch((error_: unknown) => error_);

        expect(error).toBeInstanceOf(ErrorType);
        expect(error).toBeInstanceOf(IWFError);
        expect(error).toMatchObject({ message: `Requesting Q42 failed with HTTP ${status}.`, details: { status } });
    });

    it('tells how long to wait after a rate limit, if the server does', async () => {
        http.onGet().replyOnce(429, '', { 'retry-after': '120' }).onGet().reply(429);

        await expect(requestItem('Q42', config)).rejects.toMatchObject({ retryAfter: 120 });
        await expect(requestItem('Q42', config)).rejects.toMatchObject({ retryAfter: undefined });
    });

    it('throws a NetworkError when there is no response', async () => {
        http.onGet().timeoutOnce().onGet().networkErrorOnce();

        const timeout: unknown = await requestItem('Q42', config).catch((error: unknown) => error);
        const lost: unknown = await requestItem('Q42', config).catch((error: unknown) => error);

        expect(timeout).toBeInstanceOf(NetworkError);
        expect(timeout).toMatchObject({ details: { networkCode: 'ECONNABORTED' } });
        expect(lost).toBeInstanceOf(NetworkError);
        expect(lost).not.toHaveProperty('message', expect.stringContaining('CORS'));
    });

    it('mentions CORS only when a browser gets no response', async () => {
        vi.stubGlobal('window', globalThis);
        http.onGet().replyOnce(() => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK')))
            .onGet().timeoutOnce();

        await expect(requestItem('Q42', config)).rejects.toThrow('CORS');
        await expect(requestItem('Q42', config)).rejects.not.toThrow('CORS');
    });

    it.each([
        ['a page instead of JSON', '<html></html>'],
        ['nothing', null],
        ['another item', { entities: {} }],
        ['a property', { entities: { Q42: { type: 'property', id: 'P1', datatype: 'string' } } }],
        ['a wrong revision', { entities: { Q42: { type: 'item', id: 'Q42', lastrevid: 'invalid' } } }],
        ['a quantity that the schema accepts but iwf does not', {
            entities: {
                Q42: {
                    type: 'item',
                    id: 'Q42',
                    claims: {
                        P1: [{
                            type: 'statement',
                            rank: 'normal',
                            mainsnak: {
                                snaktype: 'value',
                                property: 'P1',
                                datatype: 'quantity',
                                datavalue: { type: 'quantity', value: { amount: '+5', unit: '1', upperBound: '+1' } }
                            }
                        }]
                    }
                }
            }
        }]
    ])('throws an APIError when the server returns %s', async (_name, data) => {
        http.onGet().reply(200, data);

        await expect(requestItem('Q42', config)).rejects.toThrow(APIError);
    });

    it.each([
        [{ lastrevid: 'invalid' }, 'lastrevid'],
        [{ labels: { 'xx-new': { language: 'xx-new', value: 'New' } } }, 'labels.xx-new.language'],
        [{
            claims: {
                P1: [{
                    type: 'statement',
                    rank: 'normal',
                    mainsnak: {
                        snaktype: 'value',
                        property: 'P1',
                        datatype: 'new-datatype',
                        datavalue: { type: 'string', value: 'New' }
                    }
                }]
            }
        }, 'claims.P1.0.mainsnak.datatype']
    ])('names the part of the item that is not supported', async (part, path) => {
        http.onGet().reply(200, { entities: { Q42: { type: 'item', id: 'Q42', ...part } } });

        await expect(requestItem('Q42', config)).rejects.toMatchObject({
            message: `The server returned data for Q42 that iwf does not support, at entities.Q42.${path}`
        });
    });

    it('never prints', async () => {
        const print = (['log', 'info', 'warn', 'error'] as const).map((method) => vi.spyOn(console, method));
        http.onGet().reply(200, { entities: { Q42: { type: 'item', id: 'Q42' } } });

        await requestItem('Q42', config);

        for (const method of print) expect(method).not.toHaveBeenCalled();
    });
});
