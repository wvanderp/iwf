import { Alias } from '../../../../src';
import aliasDiff from '../../../../src/utils/diff/aliasDiff';
import { Changes } from '../../../../src/utils/diff/Changes';

describe('alias diff', () => {
    it('should diff aliases right', () => {
        const a: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }), // same
            new Alias({ language: 'en', value: 'contrast' }), // update value
            new Alias({ language: 'es', value: 'divergencia' }), // update language
            new Alias({ language: 'nl', value: 'afwijking' }), // same
            // added
        ];

        const b: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }), // same
            new Alias({ language: 'en', value: 'divergence' }), // update value
            new Alias({ language: 'fr', value: 'divergencia' }), // update language
            new Alias({ language: 'nl', value: 'afwijking' }), // same
            new Alias({ language: 'de', value: 'Verschiedenheit' }) // added
        ];

        const changes: Changes[] = [
            {
                action: 'add',
                parentID: 'Q2',
                type: 'alias',
                new: {
                    language: 'en',
                    value: 'divergence'
                }
            },
            {
                action: 'add',
                parentID: 'Q2',
                type: 'alias',
                new: {
                    language: 'fr',
                    value: 'divergencia'
                }
            },
            {
                action: 'add',
                parentID: 'Q2',
                type: 'alias',
                new: {
                    language: 'de',
                    value: 'Verschiedenheit'
                }
            },
            {
                action: 'remove',
                parentID: 'Q2',
                type: 'alias',
                old: {
                    language: 'en',
                    value: 'contrast'
                }
            },
            {
                action: 'remove',
                parentID: 'Q2',
                type: 'alias',
                old: {
                    language: 'es',
                    value: 'divergencia'
                },
            }
        ];

        expect(aliasDiff(a, b, 'Q2')).toStrictEqual(changes);
    });

    it('should not find changes if they are not there', () => {
        const a: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }),
            new Alias({ language: 'en', value: 'contrast' }),
        ];

        const b: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }),
            new Alias({ language: 'en', value: 'contrast' }),
        ];

        expect(aliasDiff(a, b, 'Q2')).toStrictEqual([]);
    });

    it('should not find changes if there are duplicated values', () => {
        const a: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }),
            new Alias({ language: 'en', value: 'contrast' }),
            new Alias({ language: 'en', value: 'contrast' }),
        ];

        const b: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }),
            new Alias({ language: 'en', value: 'contrast' }),
        ];

        expect(aliasDiff(a, b, 'Q2')).toStrictEqual([]);
    });

    it('should find all changes when the new array is empty', () => {
        const a: Alias[] = [
            new Alias({ language: 'ko', value: '차이점' }),
            new Alias({ language: 'en', value: 'contrast' }),
        ];

        const b: Alias[] = [];

        const changes: Changes[] = [
            {
                action: 'remove',
                parentID: 'Q2',
                type: 'alias',
                old: {
                    language: 'ko',
                    value: '차이점'
                }
            },
            {
                action: 'remove',
                parentID: 'Q2',
                type: 'alias',
                old: {
                    language: 'en',
                    value: 'contrast'
                }
            }
        ];

        expect(aliasDiff(a, b, 'Q2')).toStrictEqual(changes);
    });
});
