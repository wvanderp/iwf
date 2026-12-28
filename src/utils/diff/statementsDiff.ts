import diffArray from '@wvanderp/diff-arrays-of-objects';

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

/** A statement that exists on Wikidata, and therefore has an ID. */
type ExistingStatement = Statement & { id: string };

/**
 * Checks if a statement already exists on Wikidata.
 *
 * @private
 * @param statement The statement to check.
 * @returns True if the statement has an ID.
 * @example
 *     const existing = statements.filter(isExisting);
 */
function isExisting(statement: Statement): statement is ExistingStatement {
    return statement.id !== undefined;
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
    const { added, updated, removed } = diffArray(
        o.filter(isExisting),
        n.filter(isExisting),
        'id',
        {
            compareFunction: (a: Statement, b: Statement) => (a.equals(b)),
            updatedValues: diffArray.updatedValues.both
        }
    );

    const oldWithoutId = o.filter((statement) => !isExisting(statement));
    const newWithoutId = n.filter((statement) => !isExisting(statement));

    const deletedChanges = [...removed, ...withoutCounterpart(oldWithoutId, newWithoutId)].map((c) => ({
        action: 'remove' as const,
        parentID,
        type: 'statement' as const,
        old: c.toJSON()
    }));

    const addedChanges = [...added, ...withoutCounterpart(newWithoutId, oldWithoutId)].map((c) => ({
        action: 'add' as const,
        parentID,
        type: 'statement' as const,
        new: c.toJSON()
    }));

    const updatedChanges = updated.map((c) => ({
        action: 'update' as const,
        parentID,
        type: 'statement' as const,
        old: c[0].toJSON(),
        new: c[1].toJSON()
    }));

    return [...addedChanges, ...updatedChanges, ...deletedChanges];
}
