/* eslint-disable unicorn/empty-brace-spaces */
import { parse } from 'qs';
import axios from 'axios';
import upload, { generateURL, validateAuthentication } from '../../../../src/utils/api/upload';
import generateUploadData from '../../../../src/utils/api/uploadData';
import {
    BotPasswordAuth,
    Item,
    Statement,
    WikibaseItemSnak
} from '../../../../src';

// Mock axios
vi.mock('axios');
const mockedAxios = vi.mocked(axios);

// Mock BotPasswordAuth for testing
const mockBotPasswordAuth = {
    getCsrfToken: vi.fn().mockResolvedValue('mock-csrf-token'),
    getAxiosInstance: vi.fn().mockReturnValue(vi.fn())
} as unknown as BotPasswordAuth;

describe('generate url', () => {
    it('should generate a url', () => {
        const url = generateURL('https://wikidata.org', true);

        expect(url).toBe('https://wikidata.org/w/api.php?action=wbeditentity&format=json&new=item');
    });

    it('should generate a url with a custom domain', () => {
        const url = generateURL('https://test.wikidata.org', true);

        expect(url).toBe('https://test.wikidata.org/w/api.php?action=wbeditentity&format=json&new=item');
    });

    it('should generate a url without new', () => {
        const url = generateURL('https://wikidata.org', false);

        expect(url).toBe('https://wikidata.org/w/api.php?action=wbeditentity&format=json');
    });

    it('should generate a url with a origin', () => {
        const url = generateURL('https://wikidata.org', false, 'https://example.org');

        expect(url).toBe('https://wikidata.org/w/api.php?action=wbeditentity&format=json&origin=https%3A%2F%2Fexample.org');
    });

    it('should return the right url when a server is given', () => {
        expect(generateURL('https://www.wikidata.org', false)).toEqual('https://www.wikidata.org/w/api.php?action=wbeditentity&format=json');
        expect(generateURL('https://wiki.openstreetmap.org', false)).toEqual('https://wiki.openstreetmap.org/w/api.php?action=wbeditentity&format=json');
        expect(generateURL('https://wiki.openstreetmap.org/wiki/Special:EntityData', false)).toEqual('https://wiki.openstreetmap.org/w/api.php?action=wbeditentity&format=json');

        expect(generateURL('http://www.wikidata.org/wiki/Q23', false)).toEqual('http://www.wikidata.org/w/api.php?action=wbeditentity&format=json');
    });

    it('should handle a load of rubbish', () => {
        // @ts-expect-error testing
        expect(() => generateURL(42, true)).toThrow();
        expect(() => generateURL('', true)).toThrow();
        expect(() => generateURL('dasdasdsad', true)).toThrow();
    });
});

describe('validateAuthentication', () => {
    describe('unknown', () => {
        it('should throw if anonymous key not set but there is no other auth method', () => {
            expect(
                // @ts-expect-error Intentionally invalid authentication options exercise runtime validation.
                () => validateAuthentication({
                    summary: 'Upload summary',
                    tags: ['']
                })
            ).toThrow();
        });
    });

    describe('auth (BotPasswordAuth)', () => {
        it('should return auth when BotPasswordAuth is provided', () => {
            expect(
                validateAuthentication({
                    summary: 'Upload summary',
                    tags: [''],
                    auth: mockBotPasswordAuth
                })
            ).toEqual('auth');
        });
    });

    describe('anonymous', () => {
        it('should return anonymous when anonymous flag is set', () => {
            expect(
                validateAuthentication({
                    summary: 'Upload summary',
                    tags: [''],
                    anonymous: true,
                    userAgent: 'UploadTest/1.0'
                })
            ).toEqual('anonymous');
        });

        it('should throw if auth is available but the anonymous key is set', () => {
            expect(
                // @ts-expect-error Intentionally invalid authentication options exercise runtime validation.
                () => validateAuthentication({
                    summary: 'Upload summary',
                    tags: [''],
                    auth: mockBotPasswordAuth,
                    anonymous: true,
                    userAgent: 'UploadTest/1.0'
                })
            ).toThrow();
        });
    });
});

describe('upload', () => {
    const item = Item.fromNothing();

    let consoleErrorSpy: { mockRestore: () => void };

    beforeEach(() => {
        consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
        vi.clearAllMocks();
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    describe('uploading', () => {
        it('should use the anonymous token when anonymous flag is set', async () => {
            mockedAxios.mockResolvedValue({
                data: {
                    entity: { ...Item.fromNothing().toJSON(), id: 'Q42' },
                    success: 1
                }
            });

            await upload(item, {
                summary: 'Upload summary',
                tags: [''],
                anonymous: true,
                userAgent: 'UploadTest/1.0'
            });

            expect(mockedAxios).toHaveBeenCalledTimes(1);

            const callArguments = mockedAxios.mock.calls[0][0] as unknown as { data: string };
            const data = parse(callArguments.data);
            expect(data.token).toEqual('+\\');
            expect(data.summary).toEqual('Upload summary');
            expect(data.tags).toEqual('');
        });

        it('should throw when uploading does not succeed', async () => {
            mockedAxios.mockResolvedValue({
                data: {
                    error: 'something went wrong'
                }
            });

            await expect(upload(item, {
                summary: 'Upload summary',
                tags: [''],
                anonymous: true,
                userAgent: 'UploadTest/1.0'
            })).rejects.toThrow();
        });

        it('should use BotPasswordAuth when auth is provided', async () => {
            const mockAxiosInstance = vi.fn().mockResolvedValue({
                data: {
                    entity: { ...Item.fromNothing().toJSON(), id: 'Q42' },
                    success: 1
                }
            });
            const getCsrfToken = vi.fn().mockResolvedValue('test-csrf-token');
            const getAxiosInstance = vi.fn().mockReturnValue(mockAxiosInstance);
            const getUserAgent = vi.fn().mockReturnValue('test-user-agent');

            const mockAuth = {
                getCsrfToken,
                getAxiosInstance,
                getUserAgent
            } as unknown as BotPasswordAuth;

            await upload(item, {
                summary: 'Upload summary',
                auth: mockAuth
            });

            expect(getCsrfToken).toHaveBeenCalledWith('https://www.wikidata.org');
            expect(getAxiosInstance).toHaveBeenCalled();
            expect(mockAxiosInstance).toHaveBeenCalledTimes(1);

            const callArguments = mockAxiosInstance.mock.calls[0][0] as unknown as { data: string };
            const data = parse(callArguments.data);
            expect(data.token).toEqual('test-csrf-token');
        });
    });
});

describe('generateUploadData', () => {
    it('should add a remove entry for removed statements that have an id', () => {
        const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P111', 'Q2'));
        statement.id = 'S1';

        const original = new Item({
            type: 'item',
            id: 'Q1',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: { P111: [statement.toJSON()] },
            sitelinks: {}
        });

        const updated = new Item({
            type: 'item',
            id: 'Q1',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: {},
            sitelinks: {}
        });

        const data = generateUploadData(original, updated);

        expect(data.claims.P111).toBeDefined();
        expect(data.claims.P111[0]).toEqual({ remove: '', id: 'S1' });
    });

    it('should not add a remove entry for removed statements without an id', () => {
        const statement = Statement.fromSnak(WikibaseItemSnak.fromID('P222', 'Q2'));
        // no id set

        const original = new Item({
            type: 'item',
            id: 'Q2',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: { P222: [statement.toJSON()] },
            sitelinks: {}
        });

        const updated = new Item({
            type: 'item',
            id: 'Q2',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: {},
            sitelinks: {}
        });

        const data = generateUploadData(original, updated);

        expect(data.claims.P222).toBeUndefined();
    });

    it('should add remove entries for labels, descriptions, aliases and sitelinks', () => {
        const original = new Item({
            type: 'item',
            id: 'Q3',
            labels: { en: { language: 'en', value: 'OldLabel' } },
            descriptions: { en: { language: 'en', value: 'OldDescription' } },
            aliases: { en: [{ language: 'en', value: 'OldAlias' }] },
            claims: {},
            sitelinks: { enwiki: { site: 'enwiki', title: 'OldTitle' } }
        });

        const updated = new Item({
            type: 'item',
            id: 'Q3',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: {},
            sitelinks: {}
        });

        const data = generateUploadData(original, updated);

        // Labels and descriptions should be set to an empty value
        expect(data.labels.en).toEqual({ language: 'en', value: '' });
        expect(data.descriptions.en).toEqual({ language: 'en', value: '' });

        // Aliases should include a remove entry
        expect(data.aliases.en).toBeDefined();
        expect(data.aliases.en[0]).toEqual({ language: 'en', value: 'OldAlias', remove: '' });

        // Sitelinks should be set to an empty title
        expect(data.sitelinks.enwiki).toEqual({ site: 'enwiki', title: '' });
    });

    it('omits unchanged statements under a property with a removal', () => {
        const kept = Statement.fromSnak(WikibaseItemSnak.fromID('P111', 'Q10'));
        kept.id = 'S-kept';

        const removed = Statement.fromSnak(WikibaseItemSnak.fromID('P111', 'Q20'));
        removed.id = 'S-removed';

        const original = new Item({
            type: 'item',
            id: 'Q4',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: { P111: [kept.toJSON(), removed.toJSON()] },
            sitelinks: {}
        });

        const updated = new Item({
            type: 'item',
            id: 'Q4',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: { P111: [kept.toJSON()] },
            sitelinks: {}
        });

        const data = generateUploadData(original, updated);

        expect(data.claims.P111).toStrictEqual([{ remove: '', id: 'S-removed' }]);
    });

    it('should send only the remaining aliases when a language still has some', () => {
        const original = new Item({
            type: 'item',
            id: 'Q5',
            aliases: { en: [{ language: 'en', value: 'Alias1' }, { language: 'en', value: 'Alias2' }] }
        });

        const updated = new Item({
            type: 'item',
            id: 'Q5',
            labels: {},
            descriptions: {},
            aliases: { en: [{ language: 'en', value: 'Alias1' }] },
            claims: {},
            sitelinks: {}
        });

        const data = generateUploadData(original, updated);

        // Wikibase replaces the whole list with these entries, which removes Alias2
        expect(data.aliases.en).toStrictEqual([{ language: 'en', value: 'Alias1' }]);
    });

    it('keeps server metadata out of edits and leaves the items intact', () => {
        const original = new Item({ type: 'item', id: 'Q6', lastrevid: 21, pageid: 42, title: 'Q6' });
        const label = { language: 'en', value: 'New' } as const;
        const updated = new Item({ ...original.toJSON(), labels: { en: label } });

        const data = generateUploadData(original, updated);

        expect(data).toStrictEqual({ ...Item.fromNothing().toJSON(), id: 'Q6', labels: { en: label } });
        expect(original.labels).toHaveLength(0);
        expect(updated.toJSON()).toStrictEqual({ ...original.toJSON(), labels: { en: label } });
    });

    it('should return the upload shape for a new item without inventing an id', () => {
        const data = generateUploadData(Item.fromNothing(), Item.fromNothing());

        expectTypeOf(data).toEqualTypeOf<import('../../../../src/types/uploadFormat').UploadFormat>();
        expect(data).not.toHaveProperty('id');
        expect(data).toMatchObject({
            type: 'item',
            labels: {},
            descriptions: {},
            aliases: {},
            claims: {},
            sitelinks: {}
        });
    });
});
