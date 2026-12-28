import {
    Statement as wikidataStatement
} from '../../types/wikidata';
import Statement from '../../Statement';
import { QString } from '../../types/strings';

import { Change } from './Change';

export interface StatementChange extends Change {
    type: 'statement',
    action: 'add' | 'remove' | 'update';
    parentID: QString | 'unknown';
    old?: wikidataStatement;
    new?: wikidataStatement;
}

/**
 * Indexes the statements that exist on Wikidata, and therefore have an ID.
 * The property is part of the key, because Wikibase never changes the property of a statement.
 *
 * @private
 * @param statements The statements to index.
 * @returns The statements by ID and property.
 * @example
 *     const existing = indexExisting(item.statements);
 */
function indexExisting(statements: Statement[]): Map<string, Statement> {
    return new Map(
        statements
            .filter((statement) => statement.id)
            .map((statement) => [`${statement.id}:${statement.mainsnak.property}`, statement])
    );
}

/**
 * Pairs off equal statements and returns the ones that are left over.
 * Each statement is paired at most once, so the number of equal statements matters.
 *
 * @private
 * @param statements The statements to find a counterpart for.
 * @param others The statements to pair them with.
 * @returns The statements without a counterpart.
 * @example
 *     withoutCounterpart([a, a, b], [a]); // [a, b]
 */
function withoutCounterpart(statements: Statement[], others: Statement[]): Statement[] {
    const unpaired = [...others];

    return statements.filter((statement) => {
        const index = unpaired.findIndex((other) => statement.equals(other));
        if (index === -1) return true;
        unpaired.splice(index, 1);
        return false;
    });
}

/**
 * Finds the added, removed, and changed statements between two arrays.
 *
 * Statements with an ID are matched by that ID, so any edit to them is one update.
 * The exception is moving one to another property. Wikibase does not support that,
 * so it is an addition and a removal.
 *
 * Statements without an ID have no identity besides their content. They are paired with equal
 * statements without an ID, one to one: going from one to three equal statements is two additions.
 * Editing one is therefore a removal and an addition. They never match a statement that has an ID,
 * because Wikidata creates a new statement for every statement uploaded without one.
 *
 * @private
 * @param {Statement[]} o The old array.
 * @param {Statement[]} n The new array.
 * @param {QString | 'unknown'} parentID The ID of the parent of both the old and the new array.
 * @returns {StatementChange[]} The changes from the old array to the new array.
 */
export default function statementDiff(o: Statement[], n: Statement[], parentID: QString | 'unknown'): StatementChange[] {
    const oldExisting = indexExisting(o);
    const newExisting = indexExisting(n);
    const oldWithoutId = o.filter((statement) => !statement.id);
    const newWithoutId = n.filter((statement) => !statement.id);

    const added = [...newExisting].filter(([key]) => !oldExisting.has(key)).map(([, statement]) => statement);
    const removed = [...oldExisting].filter(([key]) => !newExisting.has(key)).map(([, statement]) => statement);

    const addedChanges = [...added, ...withoutCounterpart(newWithoutId, oldWithoutId)].map((statement) => ({
        action: 'add' as const,
        parentID,
        type: 'statement' as const,
        new: statement.toJSON()
    }));

    const updatedChanges: StatementChange[] = [];
    for (const [key, statement] of newExisting) {
        const previous = oldExisting.get(key);
        if (previous !== undefined && !previous.equals(statement)) {
            updatedChanges.push({
                action: 'update',
                parentID,
                type: 'statement',
                old: previous.toJSON(),
                new: statement.toJSON()
            });
        }
    }

    const deletedChanges = [...removed, ...withoutCounterpart(oldWithoutId, newWithoutId)].map((statement) => ({
        action: 'remove' as const,
        parentID,
        type: 'statement' as const,
        old: statement.toJSON()
    }));

    return [...addedChanges, ...updatedChanges, ...deletedChanges];
}
