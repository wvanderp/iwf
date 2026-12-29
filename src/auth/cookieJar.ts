interface StoredCookie {
    name: string;
    value: string;
    domain: string;
    hostOnly: boolean;
    path: string;
    expiresAt: number | undefined;
}

interface AttributeState {
    domain: string;
    hostOnly: boolean;
    path: string;
    expiresAt: number | undefined;
    hasMaxAge: boolean;
}

const domainMatches = (requestHost: string, cookieDomain: string, hostOnly: boolean): boolean => {
    if (hostOnly) {
        return requestHost === cookieDomain;
    }
    return requestHost === cookieDomain || requestHost.endsWith(`.${cookieDomain}`);
};

const pathMatches = (requestPath: string, cookiePath: string): boolean => {
    if (requestPath === cookiePath) {
        return true;
    }
    if (requestPath.startsWith(cookiePath)) {
        return cookiePath.endsWith('/') || requestPath.charAt(cookiePath.length) === '/';
    }
    return false;
};

const defaultPath = (requestPath: string): string => {
    const lastSlash = requestPath.lastIndexOf('/');
    if (lastSlash <= 0) {
        return '/';
    }
    return requestPath.slice(0, lastSlash);
};

const applyMaxAge = (state: AttributeState, attributeValue: string, now: number): void => {
    if (!/^-?\d+$/.test(attributeValue)) {
        return;
    }
    const seconds = Number(attributeValue);
    state.expiresAt = seconds <= 0 ? 0 : now + seconds * 1000;
    state.hasMaxAge = true;
};

const applyExpires = (state: AttributeState, attributeValue: string): void => {
    if (state.hasMaxAge) {
        return;
    }
    const parsedDate = Date.parse(attributeValue);
    if (!Number.isNaN(parsedDate)) {
        state.expiresAt = parsedDate;
    }
};

const applyDomain = (state: AttributeState, attributeValue: string, requestHost: string): boolean => {
    if (attributeValue.length === 0) {
        return true;
    }
    const candidate = attributeValue.replace(/^\.+/, '').toLowerCase();
    if (candidate.length === 0 || !domainMatches(requestHost, candidate, false)) {
        return false;
    }
    state.domain = candidate;
    state.hostOnly = false;
    return true;
};

const applyAttribute = (
    state: AttributeState,
    attributeName: string,
    attributeValue: string,
    requestHost: string,
    now: number
): boolean => {
    if (attributeName === 'max-age') {
        applyMaxAge(state, attributeValue, now);
    } else if (attributeName === 'expires') {
        applyExpires(state, attributeValue);
    } else if (attributeName === 'path' && attributeValue.startsWith('/')) {
        state.path = attributeValue;
    } else if (attributeName === 'domain') {
        return applyDomain(state, attributeValue, requestHost);
    }
    return true;
};

const parseAttributes = (
    attributes: string[],
    requestURL: URL,
    now: number
): AttributeState | undefined => {
    const requestHost = requestURL.hostname.toLowerCase();
    const state: AttributeState = {
        domain: requestHost,
        hostOnly: true,
        path: defaultPath(requestURL.pathname),
        expiresAt: undefined,
        hasMaxAge: false
    };

    for (const rawAttribute of attributes) {
        const equalsIndex = rawAttribute.indexOf('=');
        if (equalsIndex === -1) {
            continue;
        }
        const attributeName = rawAttribute.slice(0, equalsIndex).trim().toLowerCase();
        const attributeValue = rawAttribute.slice(equalsIndex + 1).trim();

        if (!applyAttribute(state, attributeName, attributeValue, requestHost, now)) {
            return undefined;
        }
    }

    return state;
};

const parseSetCookie = (header: string, requestURL: URL, now: number): StoredCookie | undefined => {
    const parts = header.split(';');
    const nameValue = parts[0];
    const separatorIndex = nameValue.indexOf('=');
    if (separatorIndex <= 0) {
        return undefined;
    }

    const name = nameValue.slice(0, separatorIndex).trim();
    if (name.length === 0) {
        return undefined;
    }

    const value = nameValue.slice(separatorIndex + 1).trim();
    const parsed = parseAttributes(parts.slice(1), requestURL, now);
    if (!parsed) {
        return undefined;
    }

    return {
        name,
        value,
        domain: parsed.domain,
        hostOnly: parsed.hostOnly,
        path: parsed.path,
        expiresAt: parsed.expiresAt
    };
};

/**
 * In-memory cookie jar that deduplicates cookies by domain, path, and name,
 * and drops expired or deleted cookies.
 */
export default class CookieJar {
    private readonly cookies: Map<string, StoredCookie> = new Map();

    /**
     * Parses `Set-Cookie` headers from a response and updates stored cookies.
     *
     * @param headers The `Set-Cookie` header values from a response
     * @param url The URL of the request that produced the response
     *
     * @example
     *   jar.setFromHeaders(['session=abc; Path=/'], 'https://en.wikipedia.org/w/api.php');
     */
    setFromHeaders(headers: string[], url: string): void {
        const requestURL = new URL(url);
        const now = Date.now();

        for (const header of headers) {
            const cookie = parseSetCookie(header, requestURL, now);
            if (!cookie) {
                continue;
            }

            const key = `${cookie.domain}\0${cookie.path}\0${cookie.name}`;
            if (cookie.expiresAt !== undefined && cookie.expiresAt <= now) {
                this.cookies.delete(key);
            } else {
                this.cookies.set(key, cookie);
            }
        }
    }

    /**
     * Builds the `Cookie` request header for a URL, pruning any expired cookies.
     *
     * @param url The target request URL
     * @returns The formatted `Cookie` header value, or undefined if no cookies match
     *
     * @example
     *   const header = jar.getCookieHeader('https://en.wikipedia.org/w/api.php');
     */
    getCookieHeader(url: string): string | undefined {
        const requestURL = new URL(url);
        const requestHost = requestURL.hostname.toLowerCase();
        const now = Date.now();
        const matching: string[] = [];

        for (const [key, cookie] of this.cookies) {
            if (cookie.expiresAt !== undefined && cookie.expiresAt <= now) {
                this.cookies.delete(key);
                continue;
            }
            if (
                domainMatches(requestHost, cookie.domain, cookie.hostOnly)
                && pathMatches(requestURL.pathname, cookie.path)
            ) {
                matching.push(`${cookie.name}=${cookie.value}`);
            }
        }

        return matching.length > 0 ? matching.join('; ') : undefined;
    }

    /**
     * Removes all stored cookies.
     *
     * @example
     *   jar.clear();
     */
    clear(): void {
        this.cookies.clear();
    }
}
