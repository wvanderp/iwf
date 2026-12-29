/**
 * Base class for everything that goes wrong with the server, the connection or the login.
 * Mistakes in the calling code throw a plain `Error` or `TypeError` instead.
 */
export class IWFError extends Error {
    public readonly code: string;

    public readonly wiki?: string;

    public readonly title?: string;

    public readonly details?: Record<string, unknown>;

    /**
     * Creates a new IWFError instance
     *
     * @param message The error message
     * @param code The error code
     * @param details Additional error details
     * @param [details.wiki] The wiki where the error occurred
     * @param [details.title] The title related to the error
     * @returns The created IWFError instance
     * @example
     *   throw new IWFError('An error occurred', 'SOME_ERROR_CODE', { wiki: 'enwiki' });
     */
    constructor(message: string, code: string, details?: { wiki?: string; title?: string;[key: string]: unknown }) {
        super(message);
        this.name = this.constructor.name;
        this.code = code;
        this.wiki = details?.wiki;
        this.title = details?.title;
        this.details = details;
        
    }
}

/**
 * Thrown when authentication credentials have expired
 * Typically a 401 or invalid_token response
 */
export class AuthExpiredError extends IWFError {
    /**
     * Creates a new AuthExpiredError instance
     *
     * @param message The error message
     * @param details Additional error details
     * @returns The created AuthExpiredError instance
     * @example
     *   throw new AuthExpiredError('Authentication has expired', { wiki: 'enwiki' });
     */
    constructor(message: string, details?: Record<string, unknown>) {
        super(message, 'AUTH_EXPIRED', details);
    }
}

/**
 * Thrown when user is not logged in or session is invalid
 */
export class NotLoggedInError extends IWFError {
    /**
     * Creates a new NotLoggedInError instance
     *
     * @param message The error message
     * @param details Additional error details
     * @returns The created NotLoggedInError instance
     * @example
     *   throw new NotLoggedInError('User is not logged in', { wiki: 'enwiki' });
     */
    constructor(message: string, details?: Record<string, unknown>) {
        super(message, 'NOT_LOGGED_IN', details);
    }
}

/**
 * Thrown when user lacks required permissions
 */
export class PermissionDeniedError extends IWFError {
    /**
     * Creates a new PermissionDeniedError instance
     *
     * @param message The error message
     * @param details Additional error details
     * @returns The created PermissionDeniedError instance
     * @example
     *   throw new PermissionDeniedError('User lacks permissions', { wiki: 'enwiki' });
     */
    constructor(message: string, details?: Record<string, unknown>) {
        super(message, 'PERMISSION_DENIED', details);
    }
}

/**
 * Thrown when rate limit is exceeded
 */
export class RateLimitedError extends IWFError {
    public readonly retryAfter?: number; // seconds

    /**
     * Creates a new RateLimitedError instance
     *
     * @param message The error message
     * @param [retryAfter] Suggested retry after time in seconds
     * @param details Additional error details
     * @returns The created RateLimitedError instance
     * @example
     *   throw new RateLimitedError('Rate limit exceeded', 120, { wiki: 'enwiki' });
     */
    constructor(message: string, retryAfter?: number, details?: Record<string, unknown>) {
        super(message, 'RATE_LIMITED', details);
        this.retryAfter = retryAfter;
    }
}

/**
 * Thrown when edit is blocked by abuse filter
 */
export class AbuseFilterError extends IWFError {
    public readonly filterId?: string;

    /**
     * Creates a new AbuseFilterError instance
     *
     * @param message The error message
     * @param [filterId] The ID of the abuse filter that was triggered
     * @param details Additional error details
     * @returns The created AbuseFilterError instance
     * @example
     *   throw new AbuseFilterError('Edit blocked by abuse filter', '1234', { wiki: 'enwiki' });
     */
    constructor(message: string, filterId?: string, details?: Record<string, unknown>) {
        super(message, 'ABUSE_FILTER', { ...details, filterId });
        this.filterId = filterId;
    }
}

/**
 * Thrown when content is blocked by spam blocklist
 */
export class SpamBlocklistError extends IWFError {
    /**
     * Creates a new SpamBlocklistError instance
     *
     * @param message The error message
     * @param details Additional error details
     * @returns The created SpamBlocklistError instance
     * @example
     *   throw new SpamBlocklistError('Content blocked by spam blocklist', { wiki: 'enwiki' });
     */
    constructor(message: string, details?: Record<string, unknown>) {
        super(message, 'SPAM_BLOCKLIST', details);
    }
}

/**
 * Thrown when captcha is required
 */
export class CaptchaNeededError extends IWFError {
    public readonly captchaId?: string;

    public readonly captchaType?: string;

    /**
     * Creates a new CaptchaNeededError instance
     *
     * @param message The error message
     * @param [captchaId] The ID of the required captcha
     * @param [captchaType] The type of the required captcha
     * @param details Additional error details
     * @returns The created CaptchaNeededError instance
     * @example
     *   throw new CaptchaNeededError('Captcha is required', 'captcha123', 'text', { wiki: 'enwiki' });
     */
    constructor(message: string, captchaId?: string, captchaType?: string, details?: Record<string, unknown>) {
        super(message, 'CAPTCHA_NEEDED', { ...details, captchaId, captchaType });
        this.captchaId = captchaId;
        this.captchaType = captchaType;
    }
}

/**
 * Thrown when there is no response, or when the server has a problem (HTTP 5xx). Trying again later can help.
 */
export class NetworkError extends IWFError {
    /**
     * Creates a new NetworkError instance
     *
     * @param message The error message
     * @param details Additional error details
     * @returns The created NetworkError instance
     * @example
     *   throw new NetworkError('Network request failed', { wiki: 'enwiki' });
     */
    constructor(message: string, details?: Record<string, unknown>) {
        super(message, 'NETWORK_ERROR', details);
    }
}

/**
 * Thrown when API returns an unexpected or unhandled error
 */
export class APIError extends IWFError {
    public readonly apiCode?: string;

    /**
     * Creates a new APIError instance
     *
     * @param message The error message
     * @param [apiCode] The MediaWiki API error code
     * @param details Additional error details
     * @returns The created APIError instance
     * @example
     *   throw new APIError('API returned an unknown error', 'unknown_error', { wiki: 'enwiki' });
     */
    constructor(message: string, apiCode?: string, details?: Record<string, unknown>) {
        super(message, 'API_ERROR', { ...details, apiCode });
        this.apiCode = apiCode;
    }
}

/** The messages that name the reason of a failed save, with the API error code for the same problem. */
const failedSaveReasons = new Map([
    ['actionthrottledtext', 'ratelimited'],
    ['captcha-edit-fail', 'captcha']
]);

/**
 * Finds the code that describes why the API rejected an upload.
 *
 * Wikibase reports every edit that MediaWiki refuses to save as `failed-save`,
 * and names the reason only in the messages.
 *
 * @private
 * @param error The error in the API response.
 * @param error.code The error code.
 * @param error.messages The messages that explain the error.
 * @returns The code of the reason when it is known, otherwise the error code itself.
 * @example
 *     findErrorCode({ code: 'failed-save', messages: [{ name: 'actionthrottledtext' }] }); // 'ratelimited'
 */
export function findErrorCode({ code, messages }: { code: string; messages?: { name: string }[] }): string {
    if (code !== 'failed-save' || !messages) return code;

    const reasons = messages.map((message) => failedSaveReasons.get(message.name));
    return reasons.find((reason) => reason !== undefined) ?? code;
}

/**
 * Maps MediaWiki API error codes to typed errors
 *
 * @param apiErrorCode The MediaWiki API error code
 * @param message The error message
 * @param details Additional error details
 * @param [details.wiki] The wiki where the error occurred
 * @param [details.title] The title related to the error
 * @param [retryAfter] Suggested retry delay in seconds (used for `ratelimited` and `maxlag` errors)
 *
 * @returns The mapped IWFError instance
 *
 * @example
 *   const error = mapAPIError('notloggedin', 'User is not logged in', { wiki: 'enwiki' });
 *  // error is an instance of NotLoggedInError
 *
 * @example
 *   const error = mapAPIError('maxlag', 'Server is lagged', undefined, 5);
 *  // error is a RateLimitedError with error.retryAfter === 5
 */
export function mapAPIError(
    apiErrorCode: string,
    message: string,
    details?: Record<string, unknown>,
    retryAfter?: number
): IWFError {
    switch (apiErrorCode) {
        case 'notloggedin':
        case 'assertuserfailed':
        case 'assertnameduserfailed': {
            return new NotLoggedInError(message, { ...details, apiCode: apiErrorCode });
        }

        case 'invalid_token':
        case 'mwoauth-invalid-authorization': {
            return new AuthExpiredError(message, { ...details, apiCode: apiErrorCode });
        }

        case 'permissiondenied':
        case 'badtoken':
        case 'readonly':
        case 'blocked':
        case 'autoblocked': {
            return new PermissionDeniedError(message, { ...details, apiCode: apiErrorCode });
        }

        case 'ratelimited':
        case 'maxlag': {
            return new RateLimitedError(message, retryAfter, { ...details, apiCode: apiErrorCode });
        }

        case 'abusefilter-disallowed':
        case 'abusefilter-warning': {
            return new AbuseFilterError(message, details?.filter as string, { ...details, apiCode: apiErrorCode });
        }

        case 'spamblacklist':
        case 'spam-blacklist': {
            return new SpamBlocklistError(message, { ...details, apiCode: apiErrorCode });
        }

        case 'captcha': {
            return new CaptchaNeededError(
                message,
                details?.captcha as string,
                details?.type as string,
                { ...details, apiCode: apiErrorCode }
            );
        }

        default: {
            return new APIError(message, apiErrorCode, details);
        }
    }
}
