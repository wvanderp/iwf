# 8. Keep Axios in the public API, but do not extend it

- Status: Accepted
- Date: 2026-12-29

## Context

Axios handles differences between platforms for iwf. It is also visible in the public API: `upload()` accepts
`axiosOptions`, and `AuthProvider.getAxiosInstance()` returns an Axios client.

This began as a workaround for browsers. Wikimedia blocks requests from other websites (CORS). Commit 7095fe9
from December 2023 therefore let callers pass their own Axios client, for example one that sends the
requests through their own server. Today, a custom `AuthProvider` serves that purpose.

Exposing a dependency is not good design, because replacing Axios becomes a breaking change. It is acceptable
here because Axios is a core dependency.

## Decision

- `axiosOptions` and `getAxiosInstance()` stay.
- New public API does not mention Axios.

## Consequences

- Browser apps can keep sending requests through their own server.
- Replacing Axios with `fetch` needs a major version.
