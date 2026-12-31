# Working on iwf

iwf is a TypeScript library for reading and editing Wikidata items.

## Priorities

- Code quality is more important than getting things done fast.
- Tests, documentation and readable code are all important. If you have to choose, tests come first, then
  documentation, then code.

## Decisions

Architecture decision records (ADRs) in [`adr/`](adr/) explain why iwf works the way it does.

- Read the ADRs that relate to your change before you start.
- Write a new ADR for a decision that is hard to reverse or changes the public API. Follow
  [ADR 0001](adr/0001-record-architecture-decisions.md).
- Only record decisions and reasons that the maintainer gave. Ask if you don't know the reason.
- If a task conflicts with an accepted ADR, say so before you continue.
- Some ADRs describe behaviour that the code doesn't have yet. The ADR is right, and the code has to change.

## Scope

- Support servers and browsers. Servers get preference, but a choice may never make iwf unusable for others
  ([ADR 0007](adr/0007-support-node-first-and-keep-browsers-working.md)).
- New code must work on any Wikibase, not only on Wikidata. Don't build search, bulk editing, storage or
  checks on the content of edits ([ADR 0003](adr/0003-scope-grows-from-wikidata-items-to-any-wikibase.md)).

## Public API

- Keep the public API simple and hide the complexity from the user. Document complexity that can't be hidden
  in the JSDoc.
- The simplest call must be safe and complete. Offer extra control through optional settings.
- Reject invalid data and prevent accidental data loss. Leave other choices to the caller, such as an item
  without labels.
- Reject items with unknown data ([ADR 0004](adr/0004-reject-items-with-unknown-data.md)).
- Return outcomes that the caller has to decide about, and throw failures
  ([ADR 0005](adr/0005-return-expected-outcomes-and-throw-failures.md)).
- Make classes friendly, but keep the JSON exactly as Wikidata has it
  ([ADR 0009](adr/0009-friendly-classes-with-exact-wikidata-json.md)).
- Don't add Axios to new public API ([ADR 0008](adr/0008-keep-axios-public-but-do-not-extend-it.md)).
- Require a `userAgent` ([ADR 0010](adr/0010-require-a-user-agent.md)), never print to the console
  ([ADR 0011](adr/0011-never-print-to-the-console.md)), and retry only when the caller asks for it
  ([ADR 0012](adr/0012-retry-only-when-asked.md)).
- A change that can break working code, or stop it from compiling, needs a major version. Replace the old API
  directly, without deprecating it first ([ADR 0006](adr/0006-follow-semantic-versioning-strictly.md)).

## TypeScript

- TypeScript is our first defence against bugs. Write clear types, and let the compiler infer the others.
- Don't bypass the type checker in `src/`: no `any`, type casts, `@ts-expect-error`, `@ts-ignore` or
  `@ts-nocheck`. `as const` is fine, because it doesn't turn off any checks.
- Tests may bypass it to pass invalid input.

## Dependencies

- Prefer a built-in feature once all supported platforms have it. Until then, a well-maintained package is
  fine.
- You may add a runtime dependency. Explain in the pull request why the built-in features aren't enough.

## Tests

- Prefer integration tests of the whole system over unit tests of separate parts, and real data over made-up
  data.
- Only mock HTTP requests, the clock and randomness. Never mock iwf's own modules or methods, because their
  logic is what we want to test.
- Keep coverage at 100%. If real use can't reach a branch, remove it or rule it out with types. Don't add a
  test only for the number, and don't use coverage ignore comments.
- `tests/unit` runs without a network. `tests/integration` uses the real API and should run on every push to
  `main`. This is currently turned off, because CI has no working login for test.wikidata.org.
  [DEPLOY.md](DEPLOY.md#login-for-the-integration-tests) explains which rights the login needs.

## Errors you find

- Fix every error you find, even if you didn't cause it and no matter how large it is.
- Fix the root cause, not the symptom. First write a test that reproduces the bug, then fix it.
- **Ask first** if the fix would break the public API.
- If another agent is changing the same files, tell that agent instead of fixing it yourself. If you can't
  reach it, tell the maintainer.

## Documentation

- Keep the README short: what iwf does and how to do common tasks.
- Put rules, errors and edge cases in the JSDoc of the function, so they also show up in the editor.

## Before you commit

Run `pnpm run lint` and `pnpm run test`. Fix all errors, and make sure that coverage is 100%. Never commit code
that doesn't pass.

## What you may do without asking

| Action | Allowed? |
| --- | --- |
| Create a branch, commit, push it and open a pull request | Yes |
| Merge a pull request, or push to `main` | Only when asked |
| Raise the version and publish a release, following [DEPLOY.md](DEPLOY.md) | Only when asked |
| Edit test.wikidata.org, for example with the integration tests | Yes |
| Edit www.wikidata.org or any other real wiki | Never |

Edits to a wiki are public, stay in its history, and are made in the maintainer's name.
