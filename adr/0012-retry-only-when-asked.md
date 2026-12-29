# 12. Retry only when asked

- Status: Accepted
- Date: 2026-12-29

## Context

Wikidata can refuse an edit because its servers are behind (`maxlag`) or because an account makes too many
edits. The same edit can succeed later. Waiting inside iwf is convenient, but a call may then take minutes
without the caller knowing why.

## Decision

- By default, `upload()` does not wait and retry. It throws a `RateLimitedError`.
- Callers can turn on retrying with an option.

This is about a busy server or a rate limit. Merging again after an `editconflict` is part of
[ADR 0002](0002-merge-concurrent-edits.md) and happens automatically.

## Consequences

- Without the option, a call does not take unexpectedly long.
- The option still has to be designed and built.
- To wait the right amount of time, callers need `RateLimitedError.retryAfter`, which is not set yet
  ([#23](https://github.com/wvanderp/iwf/issues/23)).
