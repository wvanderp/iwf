# 6. Follow semantic versioning strictly

- Status: Accepted
- Date: 2026-12-29

## Context

Breaking changes have been released in minor and patch versions. Version 3.2.1 made the type accepted by
`WikibaseSenseSnak.fromData()` stricter, and 3.3.0 began to reject input that earlier versions accepted.

## Decision

Any change that can break working code, or stop it from compiling, needs a new major version. This includes:

- a stricter type or validation, even if the old behaviour was a mistake;
- a different error for the same failure;
- dropping support for a Node version.

A new major version replaces the old API directly. There is no period in which both work. The release notes
explain how to migrate.

## Consequences

- Upgrading within a major version is safe.
- Major versions will be more frequent.
- The code never has two ways to do the same thing because of an old version.

## Alternatives

- **Allowing breaking bug fixes in a minor version:** a minor version could then still break working code.
- **Deprecating the old API first:** leaves two ways to do one thing for a while.
