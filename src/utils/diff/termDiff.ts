import type { QString } from '../../types/strings';
import type { LabelAndDescription } from '../../types/wikidata';

import type { Change } from './Change';

/** A label or a description. */
interface Term {
    language: string;
    value: string;
    toJSON: () => LabelAndDescription;
}

/** A change to a label or a description. */
interface TermChange<Type extends string> extends Change {
    type: Type;
    parentID: QString | 'unknown';
    old?: LabelAndDescription;
    new?: LabelAndDescription;
}

/**
 * Finds the added, removed, and changed terms between two arrays.
 * An item has at most one label and one description per language, so the language identifies it.
 *
 * @private
 * @param type The type of the terms.
 * @param o The old array.
 * @param n The new array.
 * @param parentID The ID of the parent of both the old and the new array.
 * @returns The changes from the old array to the new array.
 * @example
 *     const changes = termDiff('label', before.labels, after.labels, 'Q42');
 */
export default function termDiff<Type extends string>(
    type: Type,
    o: Term[],
    n: Term[],
    parentID: QString | 'unknown'
): TermChange<Type>[] {
    const changes: TermChange<Type>[] = [];

    for (const term of o) {
        const counterpart = n.find(({ language }) => language === term.language);

        if (counterpart === undefined) {
            changes.push({ type, action: 'remove', parentID, old: term.toJSON() });
        } else if (term.value !== counterpart.value) {
            changes.push({ type, action: 'update', parentID, old: term.toJSON(), new: counterpart.toJSON() });
        }
    }

    for (const term of n) {
        if (o.every(({ language }) => language !== term.language)) {
            changes.push({ type, action: 'add', parentID, new: term.toJSON() });
        }
    }

    return changes;
}
