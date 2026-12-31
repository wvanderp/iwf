# Improved Wikidata Format

[![Test](https://github.com/wvanderp/iwf/actions/workflows/test.yml/badge.svg)](https://github.com/wvanderp/iwf/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/dm/iwf)](https://www.npmjs.com/package/iwf)
[![codecov](https://codecov.io/gh/wvanderp/iwf/branch/main/graph/badge.svg?token=6CPZPAOAUP)](https://codecov.io/gh/wvanderp/iwf)

A TypeScript library that simplifies working with Wikidata through an intuitive object-oriented interface.
Wikidata is a free knowledge base that anyone can edit, serving as a central storage for structured data used by Wikipedia and other Wikimedia projects.

## Features

- Request and parse Wikidata items
- Object-oriented interface for working with Wikidata entities
- Full TypeScript support with comprehensive type definitions
- Upload changes back to Wikidata, merged with the edits that others made in the meantime
- Handle labels, descriptions, aliases, statements, and sitelinks
- Support for both anonymous and authenticated operations

## Requirements

- Node.js 22.18.0 or higher
- For browser usage: Modern browsers supporting ES2020+
- For authenticated operations: A Wikidata account

## Installation

```bash
pnpm add iwf
```

## Getting started

You can easily request an item from Wikidata and list all the labels. For example, Q42 represents Douglas Adams in Wikidata.
The `userAgent` is required, because Wikimedia asks every application to identify itself:

```typescript
import { requestItem } from 'iwf';

// Request the item for Douglas Adams (Q42)
const item = await requestItem('Q42', { userAgent: 'YourApp/1.0' });

// Prints all available labels in different languages
console.log(item.labels);
```

Create a new item and upload it to Wikidata. This example creates a new astronomical object:

```typescript
import { Item, BotPasswordAuth, upload, Label, Statement, WikibaseItemSnak } from 'iwf';

const item = Item.fromNothing();

// Add an English label
item.labels.push(Label.fromString('en', 'new planet'));

// Add a statement: instance of (P31) celestial body (Q634)
item.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P31', 'Q634')));

// Authenticate with bot password and upload
const auth = new BotPasswordAuth({
    username: 'YourUsername@YourBotName',
    password: 'your-bot-password',
    userAgent: 'YourApp/1.0 (your@email.com)'
});

await upload(item, {
    summary: 'Adding new astronomical object',
    auth
});
```

## Editing an existing item

Fetch an item, edit it, and upload it. Someone else may have edited it in the meantime. IWF combines both sets of
changes, and only asks you about real conflicts:

```typescript
import { requestItem, upload } from 'iwf';

const item = await requestItem('Q42', { userAgent: 'YourApp/1.0' });
item.statements[0].rank = 'preferred';

const result = await upload(item, { auth, summary: 'Update rank' });

if (result.status === 'uploaded') {
    // Includes the edits of others. Continue editing this item.
    console.log(result.item);
} else {
    // Nothing was uploaded
    showConflicts(result.conflicts);
}
```

`upload()` always compares your item with the latest version on the server first:

| What happened | Result |
| --- | --- |
| Only you changed it | Your change is uploaded |
| Only someone else changed it | Their change is kept |
| Both made the same change, or added an equal statement | Not a conflict, and nothing is duplicated |
| Both changed the same part in different ways | Conflict |
| One changed it and the other removed it | Conflict |

Statements are matched by ID and compared as a whole: if you change the rank and someone else adds a reference, that is
a conflict. Labels and descriptions are matched by language, and sitelinks by site. Aliases never conflict.

### Resolving conflicts

Every conflict has the `original`, `mine` and `theirs` version. A version is `undefined` if it does not exist there, for
example because someone removed it. Choose one, or give another answer:

```typescript
conflict.useMine();
conflict.useTheirs();
conflict.use(editedStatement);

await upload(item, { auth, summary: 'Update rank' }); // the same call as before
```

The item remembers the choices. If you did not answer every conflict, the upload returns the ones that are left. If your
version or theirs changes after you chose, you get that conflict again.

Check `conflict.type` to find out what it is about:

```typescript
import type { MergeConflict } from 'iwf';

function describe(conflict: MergeConflict): string {
    switch (conflict.type) {
        case 'statement':
            return `Statement ${conflict.id}: ${conflict.mine?.rank} or ${conflict.theirs?.rank}`;
        case 'siteLink':
            return `${conflict.site}: ${conflict.mine?.title} or ${conflict.theirs?.title}`;
        default:
            return `${conflict.type} (${conflict.language}): ${conflict.mine?.value} or ${conflict.theirs?.value}`;
    }
}
```

### Checking for conflicts beforehand

`checkForConflicts()` does the same check without uploading. It has no network access and does not change the items.

```typescript
import { checkForConflicts, requestItem } from 'iwf';

const conflicts = checkForConflicts(item, await requestItem('Q42', { userAgent: 'YourApp/1.0' })); // [] if there are none
```

### Saving unfinished edits

An item from `requestItem()` or `upload()` remembers how it was fetched. That is how IWF knows whether you removed
something or someone else added it. `toJSON()` has the Wikidata format and cannot store this, so use `toSaved()`:

```typescript
import { Item } from 'iwf';

localStorage.setItem('Q42', JSON.stringify(item.toSaved())); // edits, original and choices
const restored = Item.fromSaved(JSON.parse(localStorage.getItem('Q42')!));
```

For an item that does not remember this, such as `new Item(item.toJSON())` or one built by hand, IWF cannot tell who made
a difference. Unless nothing changed since its `lastrevid`, every existing part that differs or is missing is then a
conflict. Missing aliases are kept.

### Uploading despite conflicts

```typescript
await upload(item, { auth, summary: 'Update rank', force: true });
```

With `force`, your version wins every conflict that you did not answer. It is not a blind overwrite: edits by others that
do not conflict with yours are kept. If the item does not remember how it was fetched, nothing is removed.

## Reviewing changes

`original.diff(edited)` lists what changed between two versions of an item. Every change has a `type`, an `action`, and an `old` and/or `new` value.

```typescript
import { Item, requestItem } from 'iwf';

const original = await requestItem('Q42', { userAgent: 'YourApp/1.0' });
const edited = new Item(original.toJSON());
edited.statements[0].rank = 'preferred';

console.log(original.diff(edited));
// One change: { type: 'statement', action: 'update', old: {...}, new: {...}, parentID: 'Q42' }
```

| Part of the item | Matched by | An edit is reported as |
| --- | --- | --- |
| Label, description | language | `update` |
| Sitelink | site | `update` |
| Statement with an ID | statement ID | `update` |
| Statement without an ID | content, one to one | `add` and `remove` |
| Alias | language and value | `add` and `remove` |

Versions up to 3.3.0 reported an edited statement or sitelink title as `add` and `remove`. If your code
combines those into an edit, handle `update` instead.

Keep the ID when you edit a statement, and clear it (`statement.id = undefined`) when you copy one to add
a second statement. Wikibase cannot change the property of an existing statement, so moving one to another
property is reported as `add` and `remove`, and uploaded as a new statement with a new ID.

## Wikidata input validation

Constructors and convenience factories validate Wikidata JSON with the Zod schemas
from `@wvanderp/wikibase-datamodel-types/zod`. This covers items, labels, descriptions,
aliases, sitelinks, statements, qualifiers, references, and every supported snak
datatype. Their TypeScript JSON types are inferred from those same schemas.
Malformed fields throw an error during construction.

`requestItem()` validates API responses, and `upload()` validates edited model data
before making requests, then validates the returned entity. New items may omit
their ID, and omitted item collections become empty collections as before.

Value snaks require a `datavalue` with the correct shape and `type`. A direct snak
constructor can infer an omitted `datatype` from its class, but rejects a conflicting
one. `somevalue` and `novalue` snaks may omit `datavalue`. For example, URL snaks use
`datatype: "url"` with `datavalue.type: "string"`.

Validation follows the upstream schemas and retains the library's additional ID
and value checks. It does not look up a property's actual datatype or verify that
referenced entities exist; Wikidata can still reject an upload.

## Authentication

The library supports bot passwords, browser OAuth 2.0 with PKCE (`OAuthAuth`), and already-issued OAuth 2.0 bearer tokens (`BearerTokenAuth`). All implement the public `AuthProvider` interface accepted by `upload()`.

### Bot passwords

Bot passwords are app-specific passwords that can be created in your Wikidata account settings. Use the account and bot name together as `YourUsername@YourBotName`.

Give the bot password the grant **Edit existing pages**, and also **Create, edit, and move pages** if you create items. Without them, `upload()` throws a `PermissionDeniedError`.

```typescript
import { Item, BotPasswordAuth, Label, Statement, WikibaseItemSnak } from 'iwf';

// Create auth provider
const auth = new BotPasswordAuth({
    username: 'YourUsername@YourBotName',
    password: 'your-bot-password',
    userAgent: 'YourApp/1.0 (your@email.com)'
});

// Create and modify item
const item = Item.fromNothing();
item.labels.push(Label.fromString('en', 'new planet'));
item.statements.push(Statement.fromSnak(WikibaseItemSnak.fromID('P31', 'Q634')));

// Get CSRF token for API calls
const csrfToken = await auth.getCsrfToken('https://www.wikidata.org');
```

### Server-side OAuth access tokens

Use `BearerTokenAuth` in a TypeScript/Node server when Wikimedia has already issued your application an access token. No browser, redirect, PKCE, or session storage is required.

```typescript
import { BearerTokenAuth, requestItem, upload } from 'iwf';

const auth = new BearerTokenAuth({
    accessToken: process.env.WIKIDATA_ACCESS_TOKEN!,
    userAgent: 'wikidata-bench-editor/1.0',
});

const item = await requestItem('Q42', {
    userAgent: auth.getUserAgent(),
});
// Review and modify this item before saving.

const result = await upload(item, {
    auth,
    summary: 'Reviewed Wikidata suggestions',
    assert: 'user',
    maxLag: 5,
});
```

The provider adds `Authorization: Bearer ...` and the configured User-Agent to its HTTP client. It retrieves CSRF tokens with `assert=user`, rejects missing or anonymous tokens, and caches authenticated CSRF tokens per site origin. Use its client only with trusted Wikimedia/Wikibase endpoints. Keep the access token on your server.

#### Expiry and replacement

Optionally pass `expiresAt` as Unix epoch **seconds**. The provider rejects the token **60 seconds before expiry**, checking before every authenticated request and before using a cached CSRF token. Tokens without an expiry remain usable until the API rejects them; JWT claims are not decoded or verified locally.

No refresh is attempted. Create a new provider with a replacement access token after `AuthExpiredError`. A token rejected by the API remains rejected for the lifetime of its provider.

#### Bearer errors and CSRF recovery

- HTTP 401 and the API codes `invalid_token` and `mwoauth-invalid-authorization` throw `AuthExpiredError` and invalidate the access token.
- Session assertion failures such as `assertuserfailed` throw `NotLoggedInError`; they do not permanently invalidate the access token.
- HTTP 403 throws `PermissionDeniedError`. Other failures are the same as [everywhere else](#errors).
- A `badtoken` response throws `PermissionDeniedError` and clears the bearer provider's cached CSRF token for that site. The next explicit upload or `getCsrfToken()` call fetches a fresh CSRF token. IWF does not retry the failed write automatically.

Bearer errors omit raw Axios configs, responses, and causes to protect credentials. API errors use fixed messages and omit raw API descriptions and details.

## Upload options and errors

`AuthProvider` and `UploadOptions` are exported for custom providers and typed integrations. Only `summary` and either `auth`, or `anonymous` with a `userAgent`, are required.

### Statement IDs

- **Keep the statement IDs.** A statement without its ID is replaced by a new one, even when nothing else changed.
- **Clear the ID of a copied statement.** Two statements with the same ID throw a `TypeError`. An ID that was copied from another item is rejected by Wikibase.

### Edits at the same moment

IWF sends the revision that it merged with, as `baserevid`. If someone edits the item between that check and the upload, Wikidata answers with an edit conflict. IWF then merges again with the newest version, at most three times. After that it throws an `APIError` with the `apiCode` `editconflict`, and you can try again.

Wikibase itself combines some edits instead of reporting them, so this is not a guarantee: if two people edit the same statement at that very moment, the last edit can win. See the [Wikibase conflict reference](https://doc.wikimedia.org/Wikibase/master/php/interfaceWikibase_1_1Repo_1_1EditEntity_1_1EditEntity.html).

### Only uploading a reviewed revision: `baseRevisionId`

Normally you do not need this option. Use it when an edit may only be applied to the exact revision that was reviewed. If the item has a newer revision, the upload fails with an `APIError` with the `apiCode` `editconflict`, instead of merging. It is not retried.

Supplying `baseRevisionId` for an item without an ID, or together with `force`, throws a `TypeError` before any network request.

### Session assertions: `assert`

The optional [`assert`](https://www.mediawiki.org/wiki/API:Assert) option accepts `'user'` or `'bot'` with an authenticated provider, or `'anon'` with `anonymous: true`. Authentication and anonymous mode are mutually exclusive. Contradictory options are rejected by TypeScript and at runtime for JavaScript callers.

### Uploading from a browser: `origin`

A server only accepts requests from your web app if it allows them (CORS). In a browser, `upload()` therefore throws a `TypeError` before it sends anything if there is no `origin`:

| How you upload | What to do |
| --- | --- |
| `OAuthAuth` | Nothing, `origin` is not needed |
| Anonymous | `origin: '*'` |
| Your own `AuthProvider`, for example one that sends requests through your server | `origin` with the address of your web app |

If the browser blocks an upload anyway, the `NetworkError` mentions CORS as a likely cause.

### Errors

`requestItem()`, `upload()` and the authentication providers throw a subclass of `IWFError` for everything that goes wrong with the server, the connection or the login. Mistakes in your code, such as an invalid item or a missing `userAgent`, throw a plain `Error` or `TypeError`.

| Error | When |
| --- | --- |
| `NetworkError` | There is no response, or the server has a problem (HTTP 5xx) |
| `RateLimitedError` | Too many requests. `retryAfter` has the seconds to wait, if the server says so |
| `NotLoggedInError`, `AuthExpiredError` | You have to log in (again) |
| `PermissionDeniedError` | The server does not allow it. The message says why, such as a bot password that lacks a grant |
| `CaptchaNeededError` | The server asks for a CAPTCHA, which iwf cannot solve |
| `AbuseFilterError`, `SpamBlocklistError` | A filter of the site stopped the edit |
| `APIError` | Anything else, such as an item that does not exist or data that iwf does not support |

`details.status` has the HTTP status. After a `NetworkError`, an upload may still have been saved.

### Consistent API errors

Uploads with bearer tokens, bot passwords, browser OAuth, and anonymous sessions map API error codes to the same exported error types. For example, `assertuserfailed` produces `NotLoggedInError`, `badtoken` produces `PermissionDeniedError`, and `maxlag` produces `RateLimitedError`. Unknown API codes produce `APIError` with the original code in `apiCode`; mapped errors retain it in `details.apiCode`.

Wikibase reports rate limits and CAPTCHAs during an edit as a generic `failed-save`. IWF recognises these and throws `RateLimitedError` (`ratelimited`) and `CaptchaNeededError` (`captcha`) instead. New accounts can only make a few edits per minute, so wait a minute and try again after a `RateLimitedError`.

API error messages are fixed and do not include the API's raw `info` or response details. Missing or malformed unsuccessful responses throw `APIError`. Bearer access-token rejection follows the additional `AuthExpiredError` rules above.

## Upgrading from version 3 to 4

- **`upload()` returns a result.** Replace `const saved = await upload(item, options)` by a check of `result.status`, and use `result.item`. TypeScript points out where.
- **`userAgent` is required** by `requestItem()` and anonymous uploads, and may not be empty. There is no default any more.
- **`requestItem()`, `upload()` and the providers throw `IWFError`s** instead of Axios and Zod errors when a request fails or a response is invalid. Replace `axios.isAxiosError(error)` by `error instanceof IWFError`, and `error.response.status` by `error.details?.status`. `BearerTokenAuth` throws `RateLimitedError` for HTTP 429 and `APIError` for other HTTP 4xx errors, instead of `NetworkError`.
- **Uploads from a browser need an `origin`**, except with `OAuthAuth`. IWF used to print a warning, and now never prints anything.
- **`upload()` merges.** It used to make the item on the server equal to yours, and deleted what yours did not contain. Now it only removes what you removed. Outdated items are merged instead of rejected with `editconflict`.
- **Items built by hand** or copied with `new Item(item.toJSON())` can give conflicts. Edit the item from `requestItem()` instead, and store edits with `toSaved()`.
- **`baseRevisionId`** is no longer needed to protect the edits of others. It still rejects every newer revision.
- **`diff()`** reports an edited statement or sitelink title as one `update`, and a renamed alias as `add` and `remove`.
- **Setting any part of the value of a "no value" or "unknown value" snak**, such as `value`, `time` or `amount`, now makes it a value. You no longer need to set `snaktype` yourself. If the value is not complete, the upload is rejected.
- **The value fields of snaks**, such as `StringSnak.value`, are now getters and setters, so `{ ...snak }` does not copy them. Use `snak.toJSON()`.

## Documentation

To see all the functionality, extra documentation, and examples, visit [the documentation](https://wvanderp.github.io/iwf/).

## Where can you help?

You are already helping by using this library, but if you want to do more, there are a few things you can do:

- If you find a bug, please report it here on GitHub.
- If you have an idea for a new feature, please create an issue here on GitHub.
- If you want to help with the development, you can fork this repository and create a pull request.

Type checking uses TypeScript 7 through the `typescript7` package alias. TypeScript 6 remains installed for ESLint and TypeDoc, which require its compiler API.

There is a [FUTURE.md](FUTURE.md) file that contains ideas for future development. If you want to help, you can look there for ideas.

## License

[MIT](LICENSE)
