import { LabelAndDescription } from '../../types/wikidata';
import Label from '../../Label';
import { QString } from '../../types/strings';

import { Change } from './Change';
import termDiff from './termDiff';

export interface LabelChange extends Change {
    type: 'label',
    action: 'add' | 'remove' | 'update';
    parentID: QString | 'unknown';
    old?: LabelAndDescription;
    new?: LabelAndDescription;
}

/**
 * Finds the added, removed, and changed labels between two arrays.
 *
 * @private
 * @param o The old array.
 * @param n The new array.
 * @param parentID The ID of the parent of both the old and the new array.
 * @returns The changes from the old array to the new array.
 * @example
 *     const changes = labelDiff(before.labels, after.labels, 'Q42');
 */
export default function labelDiff(o: Label[], n: Label[], parentID: QString | 'unknown'): LabelChange[] {
    return termDiff('label', o, n, parentID);
}
