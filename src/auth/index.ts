/**
 * Authentication module for iwf
 * Provides Bot Password and OAuth 2.0 authentication for MediaWiki APIs
 */

export { default as BotPasswordAuth } from './BotPasswordAuth';
export { default as OAuthAuth } from './OAuthAuth';
export { default as BearerTokenAuth } from './BearerTokenAuth';

export type { APIErrorDetails, MappedAPIError } from './errors';

export type { AuthProvider, BearerTokenConfig, BotPasswordConfig, OAuthConfig } from './types';

export {
    IWFError,
    AuthExpiredError,
    NotLoggedInError,
    PermissionDeniedError,
    RateLimitedError,
    AbuseFilterError,
    SpamBlocklistError,
    CaptchaNeededError,
    NetworkError,
    APIError,
    mapAPIError
} from './errors';

export {
    redactHeaders,
    calculateBackoffDelay,
    parseRetryAfter
} from './utilities';
