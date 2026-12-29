import axios, { AxiosHeaders, AxiosInstance, AxiosResponse } from 'axios';
import { stringify } from 'qs';
import { Cookie, CookieJar } from 'tough-cookie';

import callServer, { APIErrorResponse, throwAPIError } from '../utils/api/callServer';
import requireUserAgent from '../utils/requireUserAgent';

import { AuthProvider, BotPasswordConfig } from './types';
import { APIError, NotLoggedInError, PermissionDeniedError } from './errors';

interface TokenResponse extends APIErrorResponse {
    query?: { tokens?: { logintoken?: string; csrftoken?: string } };
}

interface LoginResponse extends APIErrorResponse {
    login?: { result: string; reason?: string };
}

/**
 * Bot Password authentication provider
 * Uses MediaWiki Action API login with bot passwords
 */
export default class BotPasswordAuth implements AuthProvider {
    private readonly username: string;

    private readonly password: string;

    private readonly userAgent: string;

    private readonly axiosInstance: AxiosInstance;

    private loggedInSites: Set<string> = new Set();

    private csrfTokenCache: Map<string, string> = new Map();

    // Keep each wiki's login isolated even when a cookie names a shared parent domain.
    private readonly cookies = new Map<string, CookieJar>();

    /**
     * Creates a new BotPasswordAuth instance
     *
     * @param config Bot password configuration
     *
     * @example
     *   const botAuth = new BotPasswordAuth({
     *       username: 'MainAccount@BotName',
     *       password: 'botpassword123',
     *       userAgent: 'MyIWFBot/1.0 (https://example.com/my-bot-info)'
     *   });
     */
    constructor(config: BotPasswordConfig) {
        if (!config.username.includes('@')) {
            throw new Error('Bot password username must be in format "MainAccount@BotName"');
        }

        this.username = config.username;
        this.password = config.password;
        this.userAgent = requireUserAgent(config.userAgent);

        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'User-Agent': this.userAgent
            },
            withCredentials: true
        });

        // Intercept responses to store cookies
        this.axiosInstance.interceptors.response.use((response: AxiosResponse) => {
            const setCookie = response.headers instanceof AxiosHeaders
                ? response.headers.getSetCookie()
                : response.headers['set-cookie'];
            if (setCookie?.length) {
                const url = new URL(response.config.url || '');
                const jar = this.cookies.get(url.origin) ?? new CookieJar();
                for (const value of setCookie) {
                    const cookie = Cookie.parse(value);
                    if (!cookie) continue;

                    // tough-cookie measures Max-Age from the last access. Fix the expiry
                    // at receipt so a busy session cannot keep an old cookie alive.
                    const expiry = cookie.expiryDate();
                    if (expiry && cookie.maxAge !== null) {
                        cookie.expires = expiry;
                        cookie.maxAge = null;
                    }
                    jar.setCookieSync(cookie, url.href, { ignoreError: true });
                }
                this.cookies.set(url.origin, jar);
            }
            return response;
        });

        // Intercept requests to add cookies
        this.axiosInstance.interceptors.request.use((requestConfig) => {
            const url = new URL(requestConfig.url || '');
            const cookieHeader = this.cookies.get(url.origin)?.getCookieStringSync(url.href);
            if (cookieHeader) {
                requestConfig.headers.Cookie = cookieHeader;
            }
            return requestConfig;
        });
    }

    /**
     * Requests a token
     *
     * @param apiURL The URL of the API
     * @param type The type of the token
     * @returns The tokens in the response, or undefined if it has none
     * @throws {IWFError} If the request fails
     * @example
     *   const tokens = await this.requestTokens(apiURL, 'csrf');
     */
    private async requestTokens(
        apiURL: string,
        type: 'login' | 'csrf'
    ): Promise<NonNullable<TokenResponse['query']>['tokens']> {
        const parameters = stringify({
            action: 'query', meta: 'tokens', type, format: 'json'
        });
        const response = await callServer(
            `Requesting a ${type} token`,
            () => this.axiosInstance.get<TokenResponse | undefined>(`${apiURL}?${parameters}`)
        );
        throwAPIError(response, `The request for a ${type} token was rejected by the API.`);
        return response.data?.query?.tokens;
    }

    /**
     * Ensures the user is logged in to the specified site
     *
     * @param site The site URL
     * @returns Resolves when logged in
     * @throws {PermissionDeniedError} If the username or password is wrong
     * @throws {IWFError} If the login fails for another reason
     * @example
     *   await botAuth.ensureLoggedIn('https://en.wikipedia.org');
     */
    async ensureLoggedIn(site: string): Promise<void> {
        if (this.loggedInSites.has(site)) {
            return;
        }

        const siteURL = new URL(site);
        const apiURL = `${siteURL.origin}/w/api.php`;

        // Step 1: Get login token
        const loginTokens = await this.requestTokens(apiURL, 'login');
        const loginToken = loginTokens?.logintoken;
        if (!loginToken) {
            throw new NotLoggedInError('Failed to obtain login token');
        }

        // Step 2: Perform login
        const response = await callServer('The login', () => this.axiosInstance.post<LoginResponse | undefined>(
            apiURL,
            stringify({
                action: 'login',
                lgname: this.username,
                lgpassword: this.password,
                lgtoken: loginToken,
                format: 'json'
            }),
            {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            }
        ));
        throwAPIError(response, 'The login was rejected by the API.');
        if (!response.data?.login) throw new APIError('The login returned an invalid API response.');

        const { result, reason } = response.data.login;
        if (result !== 'Success') {
            throw new PermissionDeniedError(
                reason ? `Login failed: ${result} - ${reason}` : `Login failed: ${result}`,
                { site, username: this.username }
            );
        }

        this.loggedInSites.add(site);
    }

    /**
     * Get a CSRF token for the specified site
     *
     * @param site The site URL
     * @returns The CSRF token
     * @throws {IWFError} If the login or the request fails
     * @example
     *   const csrfToken = await botAuth.getCsrfToken('https://en.wikipedia.org');
     */
    async getCsrfToken(site: string): Promise<string> {
        await this.ensureLoggedIn(site);

        const cached = this.csrfTokenCache.get(site);
        if (cached) {
            return cached;
        }

        const siteURL = new URL(site);
        const apiURL = `${siteURL.origin}/w/api.php`;

        const tokens = await this.requestTokens(apiURL, 'csrf');
        const csrfToken = tokens?.csrftoken;
        if (!csrfToken || csrfToken === '+\\') {
            throw new NotLoggedInError('Failed to obtain CSRF token - may not be logged in');
        }

        this.csrfTokenCache.set(site, csrfToken);
        return csrfToken;
    }

    /**
     * Clears cached login state and tokens, forcing re-login on next request
     *
     * @example
     *   botAuth.clearCache();
     */
    clearCache(): void {
        this.loggedInSites.clear();
        this.csrfTokenCache.clear();
        this.cookies.clear();
    }

    /**
     * Gets the axios instance (for use in upload operations)
     *
     * @returns The axios instance
     *
     * @example
     *   const axiosInstance = botAuth.getAxiosInstance();
     */
    getAxiosInstance(): AxiosInstance {
        return this.axiosInstance;
    }

    /**
     * Gets the user agent string
     *
     * @returns The user agent
     *
     * @example
     *   const userAgent = botAuth.getUserAgent();
     */
    getUserAgent(): string {
        return this.userAgent;
    }
}
