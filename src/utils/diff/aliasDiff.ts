import { LabelAndDescription } from '../../types/wikidata';
import { QString } from '../../types/strings';
import Alias from '../../Alias';

import { Change } from './Change';

export interface AliasChange extends Change {
    type: 'alias',
    action: 'add' | 'remove' | 'update';
    parentID: QString | 'unknown';
    old?: LabelAndDescription;
    new?: LabelAndDescription;
}

/**
 * Finds the aliases that are missing from another array. Repeated aliases are returned once.
 *
 * @private
 * @param {Alias[]} aliases The aliases to look for.
 * @param {Alias[]} others The array to look in.
 * @returns {Alias[]} The aliases that are not in the other array.
 */
function findMissing(aliases: Alias[], others: Alias[]): Alias[] {
    return aliases.filter((alias, index) => (
        others.every((other) => !alias.equals(other))
        && aliases.findIndex((other) => alias.equals(other)) === index
    ));
}

/**
 * Finds the added and removed aliases between two arrays.
 *
 * A language can have many aliases, so an alias is identified by its language and value together.
 * That leaves nothing to update: renaming an alias is an addition and a removal.
 * The order of the aliases is ignored.
 *
 * @private
 * @param {Alias[]} o The old array.
 * @param {Alias[]} n The new array.
 * @param {QString | 'unknown'} parentID The ID of the parent of both the old and the new array.
 * @returns {AliasChange[]} The changes from the old array to the new array.
 */
export default function aliasDiff(o: Alias[], n: Alias[], parentID: QString | 'unknown'): AliasChange[] {
    const addedChanges = findMissing(n, o).map((alias) => ({
        action: 'add' as const,
        parentID,
        type: 'alias' as const,
        new: alias.toJSON()
    }));

    const deletedChanges = findMissing(o, n).map((alias) => ({
        action: 'remove' as const,
        parentID,
        type: 'alias' as const,
        old: alias.toJSON()
    }));

    return [...addedChanges, ...deletedChanges];
}
