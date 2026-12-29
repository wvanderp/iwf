# 5. Return expected outcomes and throw failures

- Status: Accepted
- Date: 2026-12-29

## Context

TypeScript cannot warn about an error that a caller forgot to handle, but it can make callers check a
returned result. Returning a result for every possible failure would make simple scripts longer.

The kinds of errors also differ. `upload()` throws iwf's own errors when the API rejects an edit, but
`requestItem()` lets Axios and Zod errors through when a request or response is wrong.

## Decision

- An outcome that normally happens and needs a decision from the caller is **returned**. An example is the
  merge conflict in [ADR 0002](0002-merge-concurrent-edits.md).
- Everything else that goes wrong is **thrown**: mistakes in the calling code, invalid data, a failed login,
  a rate limit or a lost connection.
- API, network and login failures are thrown as subclasses of `IWFError`. An invalid response from the server
  is an API failure too.
- Invalid input from the caller may throw a plain `Error`, `TypeError` or Zod error, because it is a mistake
  in the calling code.

## Consequences

- Callers can recognise API, network and login failures without knowing about Axios.
- `requestItem()` has to be changed to follow this rule. That is a breaking change for callers who catch
  Axios or Zod errors.
