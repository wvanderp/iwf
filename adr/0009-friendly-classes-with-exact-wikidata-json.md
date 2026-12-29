# 9. Offer friendly classes that keep the exact Wikidata JSON

- Status: Accepted
- Date: 2026-12-29

## Context

The Wikidata format has oddities. A date is written as `+2020-01-30T00:00:00Z`, and `11` means that it is
precise to the day. Some classes hide this: `WikibaseItemSnak.id` is simply `Q42`. Others do not:
`TimeSnak.time` and `TimeSnak.precision` contain Wikidata's own values.

## Decision

- Classes use names and types that are convenient for developers, even if Wikidata uses others.
- Reading Wikidata JSON and writing it back with `toJSON()` gives the same JSON.
- Oddities that are still visible, such as the precision numbers, are hidden over time.

## Consequences

- Developers need to know less about the Wikidata format.
- The names in iwf can differ from those in Wikidata's documentation, so the JSDoc has to explain them.
- Every datatype needs a test that converts real JSON to a class and back.
- Changing an existing property is a breaking change.
