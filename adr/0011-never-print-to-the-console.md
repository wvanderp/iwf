# 11. Never print to the console

- Status: Accepted
- Date: 2026-12-29

## Context

`requestItem()` prints a message when there is no `userAgent`, and `upload()` prints warnings about CORS in a
browser. Such messages fill the logs of an application, and the caller cannot turn them off.

## Decision

iwf never prints. If something is wrong, it throws an error.

For uploads from a browser, this means:

- If required information is missing, such as `origin`, `upload()` throws before sending anything.
- Otherwise it tries. If the browser blocks the request, the error mentions CORS as a likely cause.

It does not refuse every upload from a browser to Wikidata, because `OAuthAuth` and requests through the
caller's own server have to keep working.

## Consequences

- Applications decide themselves what ends up in their logs.
- The existing messages have to be replaced. Throwing where iwf used to warn is a breaking change.
