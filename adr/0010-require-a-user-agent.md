# 10. Require a user agent

- Status: Accepted
- Date: 2026-12-29

## Context

Wikimedia asks every client to identify itself with a user agent. Without a `userAgent`, `requestItem()` sends
`iwf/<version>`, which does not identify the application, and prints a message suggesting to set one.

## Decision

Callers must provide a `userAgent`, directly or through their `AuthProvider`. TypeScript requires it, and a
missing one throws an error at runtime. iwf has no default.

```ts
await requestItem('Q42', { userAgent: 'my-app/1.0 (me@example.com)' });
```

## Consequences

- Every application identifies itself to Wikimedia.
- Even the simplest call needs a `userAgent`.
- This is a breaking change: `requestItem('Q42')` and anonymous uploads without a `userAgent` stop working.

## Alternatives

- **Silently sending `iwf/<version>`:** keeps the simplest call shorter, but does not identify the application.
