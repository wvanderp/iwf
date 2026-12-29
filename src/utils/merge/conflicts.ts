import type Description from '../../Description';
import type Label from '../../Label';
import type SiteLink from '../../SiteLink';
import type Statement from '../../Statement';

/**
 * A part of an item that was changed in two different ways.
 *
 * Choose what to upload with `useMine()`, `useTheirs()` or `use()`. The item remembers the choice, so
 * uploading it again is enough. A later choice replaces an earlier one. A choice counts as long as the three
 * versions stay the same: when one of them changes, the conflict is reported again.
 *
 * The versions are copies. Changing them does not change the item.
 */
export interface Conflict<Type extends string, Value> {
    /** The part of the item that has the conflict. */
    type: Type;

    /** The version that editing started from. Undefined if it did not exist, or if the original is unknown. */
    original: Value | undefined;

    /** Our version. Undefined if we removed it, or if our item never had it. */
    mine: Value | undefined;

    /** The version that is on the server now. Undefined if it was removed there. */
    theirs: Value | undefined;

    /** Chooses our version. If `mine` is undefined, the part is removed from the server. */
    useMine: () => void;

    /** Chooses the version on the server. If `theirs` is undefined, the part stays removed. */
    useTheirs: () => void;

    /**
     * Chooses another value.
     *
     * It must belong to the same property, language or site, otherwise a `TypeError` is thrown.
     * A statement gets the ID of the conflict.
     */
    use: (value: Value) => void;
}

/** A conflict about a statement. */
export interface StatementConflict extends Conflict<'statement', Statement> {
    /** The ID of the statement. */
    id: string;
}

/** A conflict about a label. */
export interface LabelConflict extends Conflict<'label', Label> {
    /** The language of the label. */
    language: string;
}

/** A conflict about a description. */
export interface DescriptionConflict extends Conflict<'description', Description> {
    /** The language of the description. */
    language: string;
}

/** A conflict about a sitelink. */
export interface SiteLinkConflict extends Conflict<'siteLink', SiteLink> {
    /** The site that is linked to. */
    site: string;
}

/** Any conflict. Check `type` to find out which one. */
export type MergeConflict = StatementConflict | LabelConflict | DescriptionConflict | SiteLinkConflict;
