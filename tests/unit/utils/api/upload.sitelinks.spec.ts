import { Item, SiteLink } from '../../../../src';
import uploadPayload from '../../testUtils/uploadPayload';

describe('editing sitelinks', () => {
    const original = Item.fromNothing();
    original.id = 'Q42';
    original.sitelinks.push(
        SiteLink.fromString('enwiki', 'Old title', ['Q17437796']),
        SiteLink.fromString('nlwiki', 'Titel')
    );

    it('reports one update and keeps the new title when the title changes', async () => {
        const edited = new Item(original.toJSON());
        edited.sitelinks[0].title = 'New title';

        expect(original.diff(edited)).toStrictEqual([{
            type: 'siteLink',
            action: 'update',
            parentID: 'Q42',
            old: { site: 'enwiki', title: 'Old title', badges: ['Q17437796'] },
            new: { site: 'enwiki', title: 'New title', badges: ['Q17437796'] }
        }]);
        const payload = await uploadPayload(original, edited);
        expect(payload.sitelinks).toStrictEqual({
            enwiki: { site: 'enwiki', title: 'New title', badges: ['Q17437796'] },
            nlwiki: { site: 'nlwiki', title: 'Titel', badges: [] }
        });
    });

    it('does not keep the URL of the old page when the title changes', async () => {
        const fetched = Item.fromNothing();
        fetched.id = 'Q42';
        fetched.sitelinks.push(SiteLink.fromString('enwiki', 'Old', [], 'https://en.wikipedia.org/wiki/Old'));
        const edited = new Item(fetched.toJSON());
        edited.sitelinks[0].title = 'New';

        expect(edited.sitelinks[0].url).toBe('https://en.wikipedia.org/wiki/New');
        const payload = await uploadPayload(fetched, edited);
        expect(payload.sitelinks).toStrictEqual({ enwiki: { site: 'enwiki', title: 'New', badges: [] } });

        edited.sitelinks[0].title = 'Old';
        expect(edited.toJSON()).toStrictEqual(fetched.toJSON());
    });

    it('removes only the sitelink that was removed', async () => {
        const edited = new Item(original.toJSON());
        edited.sitelinks.pop();

        const payload = await uploadPayload(original, edited);

        expect(payload.sitelinks).toStrictEqual({
            enwiki: { site: 'enwiki', title: 'Old title', badges: ['Q17437796'] },
            nlwiki: { site: 'nlwiki', title: '' }
        });
    });
});
