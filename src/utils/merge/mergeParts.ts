import type { SavedChoice } from '../../schemas/savedItem';
import type { LabelAndDescription, SiteLink, Statement } from '../../types/wikidata';
import sha256 from '../hash';

import type { Conflict } from './conflicts';

/** A part of an item, such as a label or a statement. */
interface Part<JSONValue> {
    toJSON: () => JSONValue;
}

/** The JSON of each type of part. */
interface PartJSONs {
    statement: Statement;
    label: LabelAndDescription;
    description: LabelAndDescription;
    siteLink: SiteLink;
}

type PartType = keyof PartJSONs;
type PartJSON<Type extends PartType> = PartJSONs[Type];

/** A choice for one type of part, without its type. */
interface UntypedChoice<Type extends PartType> {
    key: string;
    versions: string;
    value?: PartJSON<Type>;
}

/** Describes how to handle one type of part. */
export interface PartKind<Type extends PartType, Value> {
    type: Type;

    /** Returns a string that is equal for parts with the same content. */
    getContent: (value: Value) => string;

    /** Creates a part from JSON. */
    create: (json: PartJSON<Type>) => Value;

    /** Turns a third answer into JSON, or throws a TypeError if it does not belong to the conflict. */
    adopt: (value: Value, key: string, conflicting: Value) => PartJSON<Type>;

    /** Prepares a part that is not on the server any more, to add it again. By default it is added as it is. */
    recreate?: (json: PartJSON<Type>) => PartJSON<Type>;

    /** Whether a part that is not on the server must have been there before. */
    isKeyFromServer: boolean;

    /** Adds the type to a choice. */
    createChoice: (choice: UntypedChoice<Type>) => SavedChoice;

    /** Checks if a choice is about this type of part. */
    isChoice: (choice: SavedChoice) => choice is SavedChoice & UntypedChoice<Type>;
}

/** The three versions of all parts of one type, by ID, language or site. */
export interface PartVersions<Value> {
    /** Undefined if the original is unknown. */
    original: Map<string, Value> | undefined;
    mine: Map<string, Value>;
    theirs: Map<string, Value>;
}

/** What to do about conflicts. */
export interface ConflictHandling {
    /** The choices that were made. */
    choices: readonly SavedChoice[];
    /** Remembers a new choice. */
    onChoice: (choice: SavedChoice) => void;
    /** Lets our version win when there is no choice. */
    force: boolean;
}

/** The result of merging all parts of one type. */
interface MergedParts<Type extends PartType, Value> {
    /** The merged parts. A part with an open conflict has the version of the server. */
    merged: Value[];
    /** The conflicts without a choice, by key. */
    conflicts: Map<string, Conflict<Type, Value>>;
}

/** The contents of the three versions of one part. A version that does not exist is undefined. */
interface Contents {
    original: string | undefined;
    mine: string | undefined;
    theirs: string | undefined;
}

/**
 * Decides which version of a part to use.
 *
 * @private
 * @param contents The contents of the three versions.
 * @param contents.original The content of the original version.
 * @param contents.mine The content of our version.
 * @param contents.theirs The content of the version on the server.
 * @param isOriginalKnown Whether the original item is known.
 * @param isKeyFromServer Whether a part that is not on the server must have been there before.
 * @returns The version to use, or 'conflict' if both sides changed it in different ways.
 * @example
 *     decide({ original: 'a', mine: 'a', theirs: 'b' }, true, false); // 'theirs'
 */
function decide(
    { original, mine, theirs }: Contents,
    isOriginalKnown: boolean,
    isKeyFromServer: boolean
): 'mine' | 'theirs' | 'conflict' {
    if (mine === theirs) return 'theirs';

    if (isOriginalKnown) {
        if (mine === original) return 'theirs';
        return theirs === original ? 'mine' : 'conflict';
    }

    // A part that only we have is new, unless its key shows that it was on the server
    return theirs === undefined && !isKeyFromServer ? 'mine' : 'conflict';
}

/** A conflict, with what is needed to answer it. */
interface PendingConflict<Type extends PartType, Value> {
    conflict: Conflict<Type, Value>;
    /** The choice that was made for exactly these versions, if there is one. */
    choice: UntypedChoice<Type> | undefined;
    mine: PartJSON<Type> | undefined;
    theirs: PartJSON<Type> | undefined;
}

/**
 * Creates a conflict for one part, and looks up the choice that was made for it.
 *
 * @private
 * @param kind The type of the part.
 * @param key The statement ID, language or site.
 * @param versions The three versions of the part.
 * @param versions.original The original version.
 * @param versions.mine Our version.
 * @param versions.theirs The version on the server.
 * @param versions.newest Their version, or ours if theirs does not exist.
 * @param contents The contents of the versions.
 * @param handling What to do about conflicts.
 * @returns The conflict and its choice.
 * @example
 *     const { conflict, choice } = createConflict(labelKind, 'en', versions, contents, handling);
 */
function createConflict<Type extends PartType, Value extends Part<PartJSON<Type>>>(
    kind: PartKind<Type, Value>,
    key: string,
    { original, mine, theirs, newest }: { original?: Value; mine?: Value; theirs?: Value; newest: Value },
    contents: Contents,
    handling: ConflictHandling
): PendingConflict<Type, Value> {
    const versions = sha256(JSON.stringify([contents.original, contents.mine, contents.theirs]));
    // Converted now, because the caller may change the versions in the conflict
    const json: { mine?: PartJSON<Type>; theirs?: PartJSON<Type> } = { mine: mine?.toJSON(), theirs: theirs?.toJSON() };

    const choose = (value?: PartJSON<Type>): void => {
        handling.onChoice(kind.createChoice({ key, versions, value }));
    };

    return {
        conflict: {
            type: kind.type,
            original,
            mine,
            theirs,
            useMine: () => { choose(json.mine); },
            useTheirs: () => { choose(json.theirs); },
            use: (value) => { choose(kind.adopt(value, key, newest)); }
        },
        choice: handling.choices
            .filter((choice) => kind.isChoice(choice))
            .find((choice) => choice.key === key && choice.versions === versions),
        mine: json.mine,
        theirs: json.theirs
    };
}

/**
 * Finds the answer to a conflict.
 *
 * @private
 * @param pending The conflict.
 * @param pending.choice The choice that was made for it.
 * @param pending.mine Our version.
 * @param pending.theirs The version on the server.
 * @param handling What to do about conflicts.
 * @param isOriginalKnown Whether the original item is known.
 * @returns The value to use, which is undefined to remove the part, or undefined if there is no answer.
 * @example
 *     const answer = findAnswer(pending, handling, true);
 */
function findAnswer<Type extends PartType, Value>(
    { choice, mine, theirs }: PendingConflict<Type, Value>,
    handling: ConflictHandling,
    isOriginalKnown: boolean
): { value: PartJSON<Type> | undefined } | undefined {
    if (choice) return { value: choice.value };
    if (!handling.force) return undefined;

    // Without an original we cannot prove that we removed something, so it is kept
    return { value: isOriginalKnown ? mine : mine ?? theirs };
}

/**
 * Creates the part that answers a conflict.
 *
 * @private
 * @param kind The type of the part.
 * @param json The answer, or undefined to remove the part.
 * @param isOnServer Whether the part is on the server now.
 * @returns The part, or undefined if it is removed.
 * @example
 *     const label = createAnswer(labelKind, { language: 'en', value: 'Douglas Adams' }, true);
 */
function createAnswer<Type extends PartType, Value>(
    kind: PartKind<Type, Value>,
    json: PartJSON<Type> | undefined,
    isOnServer: boolean
): Value | undefined {
    if (json === undefined) return undefined;
    return kind.create(isOnServer || !kind.recreate ? json : kind.recreate(json));
}

/**
 * Merges the edits on both sides to one type of part.
 *
 * @private
 * @param kind The type of the parts.
 * @param versions The three versions of the parts.
 * @param handling What to do about conflicts.
 * @returns The merged parts, in the order of the server and followed by new ones, and the open conflicts.
 * @example
 *     const { merged, conflicts } = mergeParts(labelKind, { original, mine, theirs }, handling);
 */
export default function mergeParts<Type extends PartType, Value extends Part<PartJSON<Type>>>(
    kind: PartKind<Type, Value>,
    versions: PartVersions<Value>,
    handling: ConflictHandling
): MergedParts<Type, Value> {
    const isOriginalKnown = versions.original !== undefined;
    const merged: Value[] = [];
    const conflicts = new Map<string, Conflict<Type, Value>>();
    const getContent = (value?: Value): string | undefined => value && kind.getContent(value);

    // Theirs come first, to keep the order of the server, and last, because a later value replaces an earlier one
    const newestParts = new Map([...versions.theirs, ...versions.mine, ...versions.theirs]);
    for (const [key, newest] of newestParts) {
        const original = versions.original?.get(key);
        const mine = versions.mine.get(key);
        const theirs = versions.theirs.get(key);
        const contents = { original: getContent(original), mine: getContent(mine), theirs: getContent(theirs) };

        const decision = decide(contents, isOriginalKnown, kind.isKeyFromServer);
        let result = decision === 'mine' ? mine : theirs;

        if (decision === 'conflict') {
            const pending = createConflict(kind, key, { original, mine, theirs, newest }, contents, handling);
            const answer = findAnswer(pending, handling, isOriginalKnown);
            if (answer) result = createAnswer(kind, answer.value, theirs !== undefined);
            else conflicts.set(key, pending.conflict);
        }

        if (result) merged.push(result);
    }

    return { merged, conflicts };
}
