import type Item from '../../Item';

import type { MergeConflict } from './conflicts';
import mergeItems, { findNewest } from './mergeItems';

/**
 * Checks if our edits to an item conflict with the edits that others made since we fetched it.
 *
 * `upload()` does the same check, so this is only needed to show conflicts earlier. It has no network access
 * and does not change the items.
 *
 * Conflicts that already have a choice are left out. See `upload()` for what is and is not a conflict.
 *
 * @param item Our edited item, from `requestItem()`, `upload()` or `Item.fromSaved()`.
 * @param latest The same item as it is on Wikidata now, from `requestItem()`.
 * @throws {TypeError} If the items are not versions of the same existing item, or if two of our statements
 * have the same ID.
 * @returns The conflicts, or an empty array if there are none.
 * @example
 *     const conflicts = checkForConflicts(item, await requestItem('Q42', { userAgent }));
 *     for (const conflict of conflicts) {
 *         console.log(conflict.type, conflict.original, conflict.mine, conflict.theirs);
 *     }
 */
export default function checkForConflicts(item: Item, latest: Item): MergeConflict[] {
    return mergeItems(item, findNewest(item, latest)).conflicts;
}
