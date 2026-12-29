import Alias from '../../Alias';
import Description from '../../Description';
import Item from '../../Item';
import Label from '../../Label';
import SiteLink from '../../SiteLink';
import Statement from '../../Statement';

import type { MergeConflict } from './conflicts';
import { getSiteLinkContent, getStatementContent, toComparable } from './content';
import { getHistory, setHistory } from './history';
import mergeParts, { ConflictHandling, PartKind, PartVersions } from './mergeParts';

/** The three versions of an item. */
interface ItemVersions {
    /** Undefined if the original is unknown. */
    original: Item | undefined;
    mine: Item;
    theirs: Item;
}

/**
 * Creates the function that checks a third answer for a conflict.
 *
 * @private
 * @param getKey Returns the language or site of a part.
 * @returns The function.
 * @example
 *     const adopt = adoptWithKey((label: Label) => label.language);
 */
function adoptWithKey<JSONValue, Value extends { toJSON: () => JSONValue }>(
    getKey: (value: Value) => string
): (value: Value, key: string) => JSONValue {
    return (value, key) => {
        if (getKey(value) !== key) {
            throw new TypeError(`The conflict is about "${key}", but the value is for "${getKey(value)}".`);
        }
        return value.toJSON();
    };
}

const labelKind: PartKind<'label', Label> = {
    type: 'label',
    getContent: toComparable,
    create: (json) => new Label(json),
    adopt: adoptWithKey((label) => label.language),
    isKeyFromServer: false,
    createChoice: (choice) => ({ type: 'label', ...choice }),
    isChoice: (choice) => choice.type === 'label'
};

const descriptionKind: PartKind<'description', Description> = {
    type: 'description',
    getContent: toComparable,
    create: (json) => new Description(json),
    adopt: adoptWithKey((description) => description.language),
    isKeyFromServer: false,
    createChoice: (choice) => ({ type: 'description', ...choice }),
    isChoice: (choice) => choice.type === 'description'
};

const siteLinkKind: PartKind<'siteLink', SiteLink> = {
    type: 'siteLink',
    getContent: getSiteLinkContent,
    create: (json) => new SiteLink(json),
    adopt: adoptWithKey((siteLink) => siteLink.site),
    isKeyFromServer: false,
    createChoice: (choice) => ({ type: 'siteLink', ...choice }),
    isChoice: (choice) => choice.type === 'siteLink'
};

const statementKind: PartKind<'statement', Statement> = {
    type: 'statement',
    getContent: getStatementContent,
    create: (json) => new Statement(json),
    adopt: (statement, id, conflicting) => {
        if (statement.property !== conflicting.property) {
            throw new TypeError(
                `The conflict is about ${conflicting.property}, but the statement is for ${statement.property}.`
            );
        }
        return { ...statement.toJSON(), id };
    },
    // The ID of a removed statement cannot be relied on, so Wikidata creates a new one
    recreate: (json) => ({ ...json, id: undefined }),
    isKeyFromServer: true,
    createChoice: (choice) => ({ type: 'statement', ...choice }),
    isChoice: (choice) => choice.type === 'statement'
};

/**
 * Indexes the parts of all versions by their language or site.
 *
 * @private
 * @param versions The versions of the item.
 * @param getParts Returns the parts of an item.
 * @param getKey Returns the key of a part.
 * @returns The parts of each version by key.
 * @example
 *     const labels = indexVersions(versions, (item) => item.labels, (label) => label.language);
 */
function indexVersions<Value>(
    { original, mine, theirs }: ItemVersions,
    getParts: (item: Item) => Value[],
    getKey: (value: Value) => string
): PartVersions<Value> {
    const index = (item: Item): Map<string, Value> => new Map(getParts(item).map((part) => [getKey(part), part]));
    return { original: original && index(original), mine: index(mine), theirs: index(theirs) };
}

/**
 * Checks if an alias is in a list.
 *
 * @private
 * @param aliases The list.
 * @param alias The alias to look for.
 * @returns True if the list has an equal alias.
 * @example
 *     const isNew = !includes(theirs.aliases, alias);
 */
function includes(aliases: Alias[], alias: Alias): boolean {
    return aliases.some((other) => other.equals(alias));
}

/**
 * Merges aliases. An alias is identified by its language and value, so it is only ever added or removed.
 * That is why aliases never conflict.
 *
 * @private
 * @param versions The versions of the item.
 * @param versions.original The original item, if it is known.
 * @param versions.mine Our item.
 * @param versions.theirs The item on the server.
 * @returns The merged aliases. Ours keep their order in a language that others did not change.
 * @example
 *     merged.aliases = mergeAliases(versions);
 */
function mergeAliases({ original, mine, theirs }: ItemVersions): Alias[] {
    const languages = new Set([...theirs.aliases, ...mine.aliases].map(({ language }) => language));

    return [...languages].flatMap((language) => {
        const select = (item: Item): Alias[] => item.aliases.filter((alias) => alias.language === language);

        const before = original ? select(original) : [];
        const ours = select(mine);
        const latest = select(theirs);
        if (original && toComparable(before) === toComparable(latest)) return ours;

        return [
            ...latest.filter((alias) => !includes(before, alias) || includes(ours, alias)),
            ...ours.filter((alias) => !includes(before, alias) && !includes(latest, alias))
        ];
    });
}

/**
 * Indexes the statements that have an ID.
 *
 * @private
 * @param statements The statements.
 * @returns The statements by ID.
 * @example
 *     const theirs = indexStatements(item.statements);
 */
function indexStatements(statements: Statement[]): Map<string, Statement> {
    return new Map(statements.flatMap((statement) => (statement.id ? [[statement.id, statement]] : [])));
}

/**
 * Prepares the statements for merging, and separates the ones that we added.
 *
 * - Wikibase cannot change the property of a statement. Moving one is therefore a removal and an addition.
 * - A statement that both sides added is matched by its content, because ours has no ID yet.
 *
 * @private
 * @param versions The versions of the item.
 * @returns The versions of the statements with an ID, and our new statements.
 * @example
 *     const { existing, added } = matchStatements(versions);
 */
function matchStatements(versions: ItemVersions): { existing: PartVersions<Statement>; added: Statement[] } {
    const original = versions.original && indexStatements(versions.original.statements);
    const theirs = indexStatements(versions.theirs.statements);

    const statements = versions.mine.statements.map((statement) => {
        const { id, ...json } = statement.toJSON();
        const onServer = id ? theirs.get(id) ?? original?.get(id) : undefined;
        const isMoved = onServer !== undefined && onServer.property !== statement.property;
        return isMoved ? new Statement(json) : statement;
    });
    const mine = indexStatements(statements);

    const addedByThem = [...theirs]
        .filter(([id]) => !original?.has(id) && !mine.has(id))
        .map(([id, statement]) => ({ id, statement, content: getStatementContent(statement) }));

    const added = statements.filter((statement) => {
        if (statement.id) return false;
        const content = getStatementContent(statement);
        const index = addedByThem.findIndex((candidate) => candidate.content === content);
        if (index === -1) return true;

        const [match] = addedByThem.splice(index, 1);
        mine.set(match.id, match.statement);
        return false;
    });

    return { existing: { original, mine, theirs }, added };
}

/**
 * Rejects statements that share an ID. Wikibase would keep only the last one, or reject the edit.
 *
 * @private
 * @param item The item to upload.
 * @throws {TypeError} If two statements have the same ID.
 * @example
 *     validateStatementIds(item);
 */
export function validateStatementIds(item: Item): void {
    const ids = new Set<string>();
    for (const { id } of item.statements) {
        if (!id) continue;
        if (ids.has(id)) {
            throw new TypeError(`Two statements have the ID "${id}". Clear the ID of a copied statement.`);
        }
        ids.add(id);
    }
}

/**
 * Copies an item together with what it remembers.
 *
 * @private
 * @param item The item.
 * @throws {Error} If the item was edited in a way that fails the Wikidata schema validation.
 * @returns The copy.
 * @example
 *     const mine = copyItem(item);
 */
export function copyItem(item: Item): Item {
    return setHistory(new Item(item.toJSON()), getHistory(item));
}

/**
 * Finds the most recent version of an item that we know of.
 *
 * Wikidata has many servers, and one of them may still have an older version than the original.
 *
 * @private
 * @param item Our item.
 * @param latest The item as the server returned it.
 * @returns A copy of the latest item, or the original if that is newer.
 * @example
 *     const theirs = findNewest(item, latest);
 */
export function findNewest(item: Item, latest: Item): Item {
    const { original } = getHistory(item);
    const isOutdated = Number(latest.lastrevid) < Number(original?.lastrevid);
    return new Item(isOutdated && original ? original : latest.toJSON());
}

/**
 * Finds the versions to merge.
 *
 * @private
 * @param item Our item.
 * @param theirs The newest version on the server.
 * @param baseRevisionId The revision that our item is based on, if the caller knows it.
 * @throws {TypeError} If the versions do not belong to the same existing item.
 * @returns The versions. An item without an original is based on the newest version if the revision is the same.
 * @example
 *     const versions = findVersions(item, theirs);
 */
function findVersions(item: Item, theirs: Item, baseRevisionId = item.lastrevid): ItemVersions {
    const { original: originalJSON } = getHistory(item);
    const isUpToDate = baseRevisionId !== undefined && baseRevisionId === theirs.lastrevid;
    const original = originalJSON ? new Item(originalJSON) : undefined;

    if (!item.id || item.id !== theirs.id || (original && original.id !== item.id)) {
        const ids = [item, theirs, original].map((version) => version?.id ?? 'none').join(', ');
        throw new TypeError(`Only versions of the same existing item can be compared. The IDs are ${ids}.`);
    }

    return { original: original ?? (isUpToDate ? theirs : undefined), mine: new Item(item.toJSON()), theirs };
}

/** Settings for a merge. */
interface MergeOptions {
    /** Lets our version win when there is a conflict without a choice. */
    force?: boolean;
    /** The revision that our item is based on, for an item without an original. */
    baseRevisionId?: number;
    /** The item that remembers the choices, when that is not the merged item itself. */
    owner?: Item;
}

/** The result of a merge. */
interface MergeOutcome {
    /** A new item, based on the version on the server. It is only complete when there are no conflicts. */
    merged: Item;
    /** The conflicts without a choice. */
    conflicts: MergeConflict[];
}

/**
 * Combines our edits with the edits that others made since we fetched the item.
 *
 * This is a pure function. It has no network access and changes neither item.
 *
 * @private
 * @param item Our item.
 * @param theirs The newest version on the server, see `findNewest()`.
 * @param options Settings for the merge.
 * @throws {TypeError} If the items are different ones, or two of our statements have the same ID.
 * @returns The merged item and the conflicts.
 * @example
 *     const { merged, conflicts } = mergeItems(item, findNewest(item, latest));
 */
export default function mergeItems(item: Item, theirs: Item, options: MergeOptions = {}): MergeOutcome {
    const { force = false, baseRevisionId, owner = item } = options;
    validateStatementIds(item);
    const versions = findVersions(item, theirs, baseRevisionId);

    const handling: ConflictHandling = {
        force,
        choices: getHistory(owner).choices,
        onChoice: (choice) => {
            const { original, choices } = getHistory(owner);
            const others = choices.filter(({ type, key }) => type !== choice.type || key !== choice.key);
            setHistory(owner, { original, choices: [...others, choice] });
        }
    };

    const labels = mergeParts(
        labelKind, indexVersions(versions, ({ labels: parts }) => parts, ({ language }) => language), handling
    );
    const descriptions = mergeParts(
        descriptionKind,
        indexVersions(versions, ({ descriptions: parts }) => parts, ({ language }) => language),
        handling
    );
    const siteLinks = mergeParts(
        siteLinkKind, indexVersions(versions, ({ sitelinks: parts }) => parts, ({ site }) => site), handling
    );
    const { existing, added } = matchStatements(versions);
    const statements = mergeParts(statementKind, existing, handling);

    const merged = new Item(theirs.toJSON());
    merged.labels = labels.merged;
    merged.descriptions = descriptions.merged;
    merged.aliases = mergeAliases(versions);
    merged.sitelinks = siteLinks.merged;
    merged.statements = [...statements.merged, ...added];

    return {
        merged,
        conflicts: [
            ...Array.from(labels.conflicts, ([language, conflict]) => ({ ...conflict, language })),
            ...Array.from(descriptions.conflicts, ([language, conflict]) => ({ ...conflict, language })),
            ...Array.from(siteLinks.conflicts, ([site, conflict]) => ({ ...conflict, site })),
            ...Array.from(statements.conflicts, ([id, conflict]) => ({ ...conflict, id }))
        ]
    };
}
