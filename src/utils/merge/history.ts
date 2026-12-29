import type Item from '../../Item';
import type { ItemJSON } from '../../Item';
import type { SavedChoice } from '../../schemas/savedItem';

/** What an item remembers to merge it with the edits of others. */
export interface ItemHistory {
    /** The item as it was on the server when editing started. It is undefined when that is unknown. */
    original?: ItemJSON;
    /** The choices made for conflicts. */
    choices: SavedChoice[];
}

/**
 * The history is kept in a property that is not enumerable, so that it does not show up when an item is
 * compared, copied or printed. A WeakMap or a #private field would lose it when a framework wraps the item
 * in a proxy.
 */
const historyKey = Symbol('iwf.history');

interface WithHistory {
    [historyKey]?: ItemHistory;
}

/**
 * Gets what an item remembers.
 *
 * @private
 * @param item The item.
 * @returns The history. It is empty for an item that does not remember anything.
 * @example
 *     const { original } = getHistory(item);
 */
export function getHistory(item: Item): Readonly<ItemHistory> {
    const withHistory: Item & WithHistory = item;
    return withHistory[historyKey] ?? { choices: [] };
}

/**
 * Replaces what an item remembers.
 *
 * @private
 * @param item The item.
 * @param history The new history.
 * @returns The item.
 * @example
 *     setHistory(copy, getHistory(item));
 */
export function setHistory(item: Item, history: ItemHistory): Item {
    return Object.defineProperty(item, historyKey, { value: history, configurable: true, enumerable: false });
}

/**
 * Remembers the current contents of an item as its original.
 *
 * @private
 * @param item An item as it is on the server.
 * @returns The item.
 * @example
 *     return rememberOriginal(new Item(json));
 */
export function rememberOriginal(item: Item): Item {
    return setHistory(item, { original: item.toJSON(), choices: [] });
}
