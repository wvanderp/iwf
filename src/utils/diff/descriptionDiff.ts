import { LabelAndDescription } from '../../types/wikidata';
import Description from '../../Description';
import { QString } from '../../types/strings';

import { Change } from './Change';
import termDiff from './termDiff';

export interface DescriptionChange extends Change {
    type: 'description',
    action: 'add' | 'remove' | 'update';
    parentID: QString | 'unknown';
    old?: LabelAndDescription;
    new?: LabelAndDescription;
}

/**
 * Finds the added, removed, and changed descriptions between two arrays.
 *
 * @private
 * @param o The old array.
 * @param n The new array.
 * @param parentID The ID of the parent of both the old and the new array.
 * @returns The changes from the old array to the new array.
 * @example
 *     const changes = descriptionDiff(before.descriptions, after.descriptions, 'Q42');
 */
export default function descriptionDiff(o: Description[], n: Description[], parentID: QString | 'unknown'): DescriptionChange[] {
    return termDiff('description', o, n, parentID);
}
