# 3. Grow from Wikidata items to every Wikibase

- Status: Accepted
- Date: 2026-12-29

## Context

iwf reads and writes items on Wikidata. A `server` option already lets callers use other Wikibase sites, but
some code still assumes Wikidata. `QuantitySnak.fromNumbers()`, for example, always writes units as
`http://www.wikidata.org/entity/Q...`, which is wrong on another Wikibase.

## Decision

The scope grows in stages:

1. Items on Wikidata.
2. Other entities on Wikidata, such as properties and lexemes.
3. Other Wikibase sites, and in the end all of them, including Wikimedia Commons.

New code must already work on any Wikibase. An assumption that only holds on Wikidata is a bug today, even
though full support for other sites is a later stage. Wikidata may be the default.

These stay out of scope:

- searching for items, including SPARQL;
- bulk editing: queues, batches and rate control for many edits;
- storage and caching;
- judging the content of an edit, such as property constraints or notability.

## Consequences

- Features take a little more work, because they cannot assume Wikidata.
- Callers build searching, queues and storage around iwf themselves.
- Existing assumptions about Wikidata have to be fixed, starting with
  [#25](https://github.com/wvanderp/iwf/issues/25).
