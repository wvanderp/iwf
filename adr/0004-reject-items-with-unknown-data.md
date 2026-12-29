# 4. Reject items that contain unknown data

- Status: Accepted
- Date: 2026-12-29

## Context

Wikidata sometimes adds datatypes and languages that iwf does not know yet. Other Wikibase sites can add
their own datatypes through extensions. Q124547409, for example, could not be loaded because one statement
used a lexeme, which iwf did not support at the time.

## Decision

If any part of an item is unknown to iwf, loading the whole item fails. This applies to every Wikibase.
Support for a new datatype is added to iwf itself.

The reasons are:

- **It protects the data.** Editing and uploading something iwf does not understand could damage it.
- **Types can be trusted.** If an item loads, its TypeScript types are true. Callers never have to handle an
  unknown case.
- **Gaps become visible.** A failure gets reported and fixed, while a silent fallback could hide it for years.
- **The code stays simpler.** There is no second path for data that iwf cannot interpret.

## Consequences

- When Wikidata adds something new, affected items cannot be loaded until iwf is updated.
- Items on a Wikibase with its own datatypes may not load until iwf supports those datatypes.

## Alternatives

- **Keeping the unknown part as raw JSON:** needs more code, and callers must handle a type they cannot
  interpret.
- **Leaving the unknown part out:** `upload()` could mistake the missing part for a deletion.
- **Letting callers register their own datatypes:** adds an extension API to design and maintain.
