# 2. Merge concurrent edits using the original that an item remembers

- Status: Accepted
- Date: 2026-12-28

## Context

An app can hold edits to an item for a long time. Meanwhile, someone else may edit the same item.
`upload()` can then only overwrite their edit or, with `baseRevisionId`, reject the whole upload.

Combining both edits takes three versions: the original, ours, and the latest on Wikidata. When a
statement is on Wikidata but not in our version, only the original tells whether we removed it or someone
else added it.

Asking callers to keep and pass that original themselves is clumsy. It is also easy to edit it by
accident, or to pass the wrong one.

## Decision

### Items remember their original

- Items returned by `requestItem()` and `upload()` privately remember an untouched copy of themselves.
- `toJSON()` keeps the Wikidata format, so it does not contain the original.
- iwf does not store edits; that is up to the caller. `item.toSaved()` returns one plain object with the
  edited item, its original and the choices made so far. `Item.fromSaved()` restores it.

### `upload()` merges

- It always fetches the latest item from the server it uploads to, merges with it, and sends that revision
  as `baserevid`. No option skips this comparison.
- If that server still has an older revision than the original, the original is the latest version we know.
- It returns `{ status: 'uploaded', item }` or `{ status: 'conflict', conflicts }`. With conflicts, nothing
  is uploaded.
- If Wikidata reports `editconflict` because of an edit after that fetch, it fetches and merges again, at
  most 3 times.
- `baseRevisionId` keeps its strict meaning: reject the upload if the item changed.

### An existing item without an original

If its `lastrevid` or `baseRevisionId` is still the latest revision, the latest item is the original.

Otherwise we cannot tell who made a difference. Every existing part that differs from the latest item, or is
missing on our side, is therefore a conflict, and so is a statement with an ID that the latest item does not
have. New statements without an ID are simply added, and so are labels, descriptions and sitelinks that the
latest item does not have.
Aliases never conflict, so an alias that is missing on our side is kept.

### `force: true` uploads despite conflicts

- Our version wins every conflict that has no choice yet. Choices already made still apply.
- It is not a blind overwrite: other people's edits that do not conflict with ours are kept.
- Without an original, our edits win, but nothing is removed, because we cannot prove that we removed it.
- It cannot be combined with `baseRevisionId`, because they ask for opposite things.
- `upload()` then never returns `conflict`, and its TypeScript return type says so.

### `checkForConflicts(item, latest)` checks beforehand

It returns the list of unresolved conflicts, which is empty if there are none. It is a pure function: it
has no network access and changes neither item. `upload()` uses the same merge code, which stays internal.

### Conflicts are resolved on the conflict

- A conflict has `original`, `mine` and `theirs`. A version is `undefined` if it does not exist there.
- `useMine()`, `useTheirs()` and `use(value)` record a choice on the item. The next
  `checkForConflicts()` or `upload()` takes it into account.
- A choice only counts while all three versions are the same as when it was made. Otherwise the conflict
  is reported again.

### Merge rules

- Only what we removed ourselves is removed.
- Statements are matched by ID and merged as a whole. Different edits to one statement are a conflict,
  even if one changes the rank and the other a reference.
- The same change on both sides is not a conflict. Equal statements added on both sides are added once.
- Labels and descriptions are matched by language, and sitelinks by site.
- Aliases are matched by language and value, so they never conflict. Our order is kept in a language that
  nobody else changed.
- A statement that moved to another property is a removal and an addition, because Wikibase cannot change
  the property of a statement.
- Hashes are ignored, because Wikidata generates them.
- Items with different IDs are rejected.

## Consequences

- The simplest code, request, edit and upload, is also the safe code.
- `upload()` returns a result instead of an `Item`, and reports conflicts for uploads it used to accept.
  Both are breaking changes, so this is released as 4.0.0.
- Apps can show conflicts beforehand, but not the merged item, because the merge itself is not exported.
- Remembering the original roughly doubles the memory used per requested item.
- `new Item(item.toJSON())` has no original. A caller who saves only `toJSON()` gets more
  conflicts, but does not silently delete other people's edits.

## Alternatives

- **Exporting `mergeItems()`:** the name suggests that it changes something, while callers only want to know
  whether there are conflicts.
- **A `force` that overwrites the whole item:** deletes edits that the caller has never seen.
- **Passing `base` to `upload()`:** callers have to manage two items and can mix them up.
- **An edit session object that holds both items:** protects as well, but adds a concept to learn.
- **An `onConflict` callback:** the upload would stay open while the user decides, and could not survive
  closing the app.
- **Throwing an error with the conflicts:** `upload()` could keep returning an `Item`, so 3.x would be
  possible. But conflicts are an expected outcome, and TypeScript cannot warn about an unhandled error.
