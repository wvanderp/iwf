# 13. Accept a full unit URI in QuantitySnak.fromNumbers

- Status: Proposed
- Date: 2026-12-29

## Context

As described in [#25](https://github.com/wvanderp/iwf/issues/25) and
[ADR 0003](0003-scope-grows-from-wikidata-items-to-any-wikibase.md), the same item ID can refer to
different units on different Wikibase sites. Existing calls with an item ID must keep using Wikidata.

## Decision

Allow the optional unit argument to be a full HTTP or HTTPS entity URI. Keep the Wikidata expansion
for a bare item ID and the value `1` for a quantity without a unit.

## Consequences

Callers can supply the exact unit URI used by their Wikibase when creating the quantity.
The URI appears unchanged in the JSON, independently of the server used for a later upload.
