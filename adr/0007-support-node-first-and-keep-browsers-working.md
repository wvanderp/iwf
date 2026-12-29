# 7. Support Node first and keep browsers working

- Status: Accepted
- Date: 2026-12-29

## Context

iwf runs on servers and in browsers. The maintainer's own tools mostly run on servers. The browser tests were
removed in commit 80fb149, so nothing currently proves that iwf works in a browser.

## Decision

- When the needs of servers and browsers differ, servers get preference. A choice may never make iwf unusable
  for browser users.
- Code that browsers also use may not depend on Node-only features. A bug in a browser is a real bug.
- Every LTS version that Node still maintains is supported. Dropping one needs a major version, as described
  in [ADR 0006](0006-follow-semantic-versioning-strictly.md).

## Consequences

- Tests run on Node. Browser problems may only be found by users.
- A feature of the platform can only be used once all supported Node versions and browsers have it.
