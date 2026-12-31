# Deploying iwf

This guide will instruct you on how to deploy iwf

## Pre-commit

First, run `pnpm run lint` and `pnpm run test` and `pnpm run test:all` to lint and test the project.

`pnpm run test:all` also runs the integration tests, which need [a login for test.wikidata.org](#login-for-the-integration-tests).

See if the results are acceptable. Then, push the result to Github.

### Login for the integration tests

The integration tests edit item [Q231400](https://test.wikidata.org/wiki/Q231400) on test.wikidata.org. These edits are public and are made in the name of your account.

1. Log in on test.wikidata.org and create a bot password on [Special:BotPasswords](https://test.wikidata.org/wiki/Special:BotPasswords).
2. Select these grants. iwf doesn't need any others:

   | Grant | Needed for |
   | --- | --- |
   | **Edit existing pages** | The integration tests, and everything else that changes or merges existing items. Only this grant contains the `item-term` right, which is needed to change labels, descriptions and aliases |
   | **Create, edit, and move pages** | Creating items, which the integration tests don't do yet |

3. Put the login in `.env` in the root of the project, which git ignores:

   ```ini
   WIKIDATA_USERNAME=YourUsername@YourBotName
   WIKIDATA_PASSWORD=your-bot-password
   ```

4. Run `pnpm run test:all`.

| Error | Cause |
| --- | --- |
| `PermissionDeniedError` with `permissiondenied` | The bot password lacks the grant from step 2 |
| `CaptchaNeededError` | The login lacks the `skipcaptcha` right. It is part of the grant **Basic rights**, so selecting more grants doesn't help. On 2026-12-31 this happened with an autoconfirmed account, although that group should have the right. The cause is not known yet |

## Tagging

* Bump the `version` field in `package.json` (for example with `pnpm version --no-git-tag-version X.Y.Z`) and commit it
* Create tag a new version on Github
  * The tag should be in the format `vX.Y.Z` where X is the major version, Y is the minor version, and Z is the patch number
  * Choose the number to increment with [ADR 0006](adr/0006-follow-semantic-versioning-strictly.md). Any change that can break working code needs a new major version
  * The tag must equal `v` followed by the `package.json` version (for example `v1.2.3` for version `1.2.3`), otherwise the publish workflow fails
* Write the change notes
* When the tag is saved, Github actions will trigger a build and upload to npm, and the building of the new documentation

## Automatic Release

When a new release is published, the workflow checks out its tag, verifies that the release tag matches the `package.json` version, installs Node.js 24, builds and tests, then publishes to npm using a short-lived OIDC credential. The workflow can also be started manually for an existing release tag.

Before the first OIDC publish, configure npm trusted publishing for the `iwf` package:

1. Open the package's **Settings → Trusted publishing** page on npm.
2. Select **GitHub Actions**.
3. Set the GitHub user to `wvanderp`, repository to `iwf`, and workflow filename to `publish.yml`.
4. Allow direct `npm publish` and save the trusted publisher.

No npm token is required by the workflow. After verifying the first OIDC publish, revoke any obsolete automation token and set npm publishing access to require two-factor authentication while disallowing tokens.
