import axios, { AxiosInstance } from 'axios';
import { z } from 'zod';

import apiURL from '../utils/api/apiUrl';
import callServer, { APIErrorResponse, throwAPIError } from '../utils/api/callServer';
import isBrowser from '../utils/isBrowser';
import { generateCodeVerifier, generateCodeChallenge } from '../utils/pkce';
import requireUserAgent from '../utils/requireUserAgent';

import { AuthProvider, OAuthConfig } from './types';
import { APIError, AuthExpiredError, IWFError, NotLoggedInError, PermissionDeniedError } from './errors';

const AUTH_BASE_URL = 'https://meta.wikimedia.org/w/rest.php/oauth2';

// The parts of a browser that the login uses. iwf is compiled without the types of a browser, because most of
// it also runs on a server. Only use these after isBrowser().
declare const location: { href: string };
declare const sessionStorage: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
};

/**
 * OAuth 2.0 scopes required for reading and writing to Wikibase
 * See: https://www.mediawiki.org/wiki/OAuth/For_Admins
 */
const OAUTH_SCOPES = [
    'basic',
    'createeditmovepage',
    'uploadfile',
    'uploadeditmovefile'
].join(' ');

interface TokenSet {
    accessToken: string;
    refreshToken?: string;
    expiresAt: number; // Unix epoch seconds
}

interface CsrfTokenResponse extends APIErrorResponse {
    query?: { tokens?: { csrftoken?: string } };
}

const TokenResponseSchema = z.object({
    access_token: z.string(),
    refresh_token: z.string().optional(),
    expires_in: z.number()
});

/**
 * Requests an access token.
 *
 * @param parameters The parameters of the grant.
 * @param userAgent Identifies the application.
 * @throws {IWFError} If the request fails. The HTTP status is in its details.
 * @returns The tokens.
 * @example
 *     const tokens = await requestTokens({ grant_type: 'refresh_token', client_id, refresh_token }, userAgent);
 */
async function requestTokens(parameters: Record<string, string>, userAgent: string): Promise<TokenSet> {
    const response = await callServer('Requesting an access token', () => axios.post<unknown>(
        `${AUTH_BASE_URL}/access_token`,
        new URLSearchParams(parameters).toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': userAgent } }
    ));

    const { success, data } = TokenResponseSchema.safeParse(response.data);
    if (!success) throw new APIError('The request for an access token returned an invalid response.');

    return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: Math.floor(Date.now() / 1000) + data.expires_in
    };
}

/**
 * Checks if the server rejected a login or refresh token, instead of having another problem.
 *
 * @param error The error of `requestTokens()`.
 * @returns True if the user has to log in again.
 * @example
 *     if (isRejectedGrant(error)) this.logout();
 */
function isRejectedGrant(error: unknown): boolean {
    return error instanceof IWFError && (error.details?.status === 400 || error.details?.status === 401);
}

/**
 * OAuth 2.0 authentication provider using Authorization Code flow with PKCE.
 *
 * Designed for use in browser environments where a redirect-based OAuth flow is possible.
 * Uses `sessionStorage` to temporarily hold PKCE state during the authorization redirect.
 *
 * The public interface (`getCsrfToken`, `getAxiosInstance`, `getUserAgent`) is compatible
 * with `BotPasswordAuth`, so the two can be used interchangeably in upload options.
 *
 * @example
 *   const auth = new OAuthAuth({
 *       clientId: 'my-oauth-client-id',
 *       redirectUri: 'https://my-app.example.com/callback',
 *       userAgent: 'MyApp/1.0'
 *   });
 *
 *   // Start the login flow (redirects the browser to Wikimedia)
 *   await auth.login();
 *
 *   // After Wikimedia redirects back to redirectUri, handle the callback:
 *   await auth.handleCallback();
 *
 *   // Now you can use the auth instance with upload()
 *   await upload(item, { auth, summary: 'OAuth upload' });
 */
export default class OAuthAuth implements AuthProvider {
    private readonly clientId: string;

    private readonly redirectUri: string;

    private readonly userAgent: string;

    private tokens: TokenSet | undefined;

    private csrfTokenCache: Map<string, string> = new Map();

    /**
     * Creates a new OAuthAuth instance
     *
     * @param config OAuth 2.0 configuration
     * @example
     *   const auth = new OAuthAuth({
     *       clientId: 'my-client-id',
     *       redirectUri: 'https://my-app.example.com/auth/callback',
     *       userAgent: 'MyApp/1.0 (https://my-app.example.com)'
     *   });
     */
    constructor(config: OAuthConfig) {
        this.clientId = config.clientId;
        this.redirectUri = config.redirectUri;
        this.userAgent = requireUserAgent(config.userAgent);
    }

    /**
     * Initiates the OAuth 2.0 Authorization Code + PKCE flow.
     * Redirects the browser to the Wikimedia authorization endpoint.
     *
     * Must be called in a browser environment.
     *
     * @returns Resolves before the redirect (the page will navigate away)
     * @throws {Error} If called outside a browser environment
     * @example
     *   await auth.login();
     *   // browser navigates to Wikimedia login page
     */
    async login(): Promise<void> {
        if (!isBrowser()) {
            throw new TypeError('OAuthAuth.login() can only be called in a browser environment.');
        }

        const state = generateCodeVerifier(32);
        const verifier = generateCodeVerifier();
        const challenge = await generateCodeChallenge(verifier);

        sessionStorage.setItem('iwf_oauth_state', state);
        sessionStorage.setItem('iwf_oauth_verifier', verifier);

        const parameters = new URLSearchParams({
            client_id: this.clientId,
            response_type: 'code',
            redirect_uri: this.redirectUri,
            scope: OAUTH_SCOPES,
            state,
            code_challenge: challenge,
            code_challenge_method: 'S256'
        });

        location.href = `${AUTH_BASE_URL}/authorize?${parameters.toString()}`;
    }

    /**
     * Handles the OAuth 2.0 callback after Wikimedia redirects back.
     * Reads `?code` and `?state` from the current URL, validates state,
     * exchanges the authorization code for tokens, and stores them.
     *
     * Must be called on the page matching `redirectUri`.
     *
     * @returns Resolves when tokens have been stored
     * @throws {NotLoggedInError} If the OAuth state is invalid, the code is missing, or the login is rejected
     * @throws {IWFError} If the token exchange fails for another reason. The login has to be started again
     * @example
     *   // On your callback page:
     *   await auth.handleCallback();
     *   window.location.href = '/';
     */
    async handleCallback(): Promise<void> {
        if (!isBrowser()) {
            throw new TypeError('OAuthAuth.handleCallback() can only be called in a browser environment.');
        }

        const url = new URL(location.href);
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        const error = url.searchParams.get('error');
        const errorDescription = url.searchParams.get('error_description');

        const storedState = sessionStorage.getItem('iwf_oauth_state');
        const verifier = sessionStorage.getItem('iwf_oauth_verifier');

        if (error) {
            throw new PermissionDeniedError(
                `OAuth error: ${error} - ${errorDescription ?? 'unknown'}`,
                { details: error }
            );
        }

        if (!verifier || !storedState) {
            // Already processed or stale — if we already have tokens, continue silently
            if (this.tokens) {
                return;
            }

            throw new NotLoggedInError('OAuth callback state is missing. Please start the login flow again.');
        }

        if (!code || state !== storedState) {
            throw new NotLoggedInError('OAuth state mismatch or missing authorization code.');
        }

        // Clear session storage before the request to prevent replay on double-render
        sessionStorage.removeItem('iwf_oauth_state');
        sessionStorage.removeItem('iwf_oauth_verifier');

        try {
            this.tokens = await requestTokens({
                grant_type: 'authorization_code',
                client_id: this.clientId,
                code,
                redirect_uri: this.redirectUri,
                code_verifier: verifier
            }, this.userAgent);
        } catch (error) {
            if (!isRejectedGrant(error)) throw error;
            throw new NotLoggedInError('The OAuth login was rejected. Please start the login flow again.');
        }

        // Clear CSRF cache since we have new credentials
        this.csrfTokenCache.clear();
    }

    /**
     * Returns a valid access token, refreshing it if it has expired.
     *
     * @returns The access token
     * @throws {NotLoggedInError} If no tokens are stored (user has not logged in)
     * @throws {AuthExpiredError} If the token has expired and cannot be refreshed
     * @throws {IWFError} If refreshing fails for another reason, such as a lost connection. You can try again
     * @example
     *   const token = await auth.getValidAccessToken();
     */
    async getValidAccessToken(): Promise<string> {
        if (!this.tokens) {
            throw new NotLoggedInError('Not authenticated. Call login() and handleCallback() first.');
        }

        const now = Math.floor(Date.now() / 1000);

        // Token is still valid (with 60-second buffer)
        if (now < this.tokens.expiresAt - 60) {
            return this.tokens.accessToken;
        }

        // Attempt to refresh
        const { refreshToken } = this.tokens;
        if (refreshToken) {
            try {
                const tokens = await requestTokens({
                    grant_type: 'refresh_token',
                    client_id: this.clientId,
                    refresh_token: refreshToken
                }, this.userAgent);
                this.tokens = { ...tokens, refreshToken: tokens.refreshToken ?? refreshToken };
                this.csrfTokenCache.clear();
                return tokens.accessToken;
            } catch (error) {
                // With any other problem, the refresh token can still work later
                if (!isRejectedGrant(error)) throw error;
            }
        }

        this.tokens = undefined;
        throw new AuthExpiredError('OAuth access token has expired and could not be refreshed. Please log in again.');
    }

    /**
     * Gets a CSRF token for the specified site using the OAuth Bearer token.
     *
     * For OAuth CORS requests the MediaWiki API requires both:
     * - `crossorigin=` query parameter
     * - `Authorization: Bearer <token>` header
     *
     * @param site The site URL (e.g. `https://www.wikidata.org`)
     * @returns The CSRF token
     * @throws {NotLoggedInError} If you are not logged in
     * @throws {AuthExpiredError} If the OAuth session is no longer valid
     * @throws {IWFError} If the request fails for another reason
     * @example
     *   const csrfToken = await auth.getCsrfToken('https://www.wikidata.org');
     */
    async getCsrfToken(site: string): Promise<string> {
        const cached = this.csrfTokenCache.get(site);
        if (cached) {
            return cached;
        }

        const token = await this.getValidAccessToken();

        const parameters = new URLSearchParams({
            action: 'query',
            meta: 'tokens',
            type: 'csrf',
            format: 'json',
            formatversion: '2',
            crossorigin: ''
        });

        const response = await callServer('Requesting a CSRF token', () => axios.get<CsrfTokenResponse | undefined>(
            `${apiURL(site)}?${parameters.toString()}`,
            { headers: { Authorization: `Bearer ${token}`, 'User-Agent': this.userAgent } }
        ));
        throwAPIError(response, 'The request for a CSRF token was rejected by the API.');

        const csrfToken = response.data?.query?.tokens?.csrftoken;

        if (!csrfToken || csrfToken === '+\\') {
            throw new NotLoggedInError(
                'Received anonymous CSRF token — OAuth authentication was not recognised by the API. Try logging in again.'
            );
        }

        this.csrfTokenCache.set(site, csrfToken);
        return csrfToken;
    }

    /**
     * Returns an axios instance pre-configured with the OAuth Bearer token.
     * Each request made through this instance will include an `Authorization: Bearer` header
     * populated with a freshly-validated access token, and the `crossorigin` parameter that the MediaWiki API
     * requires to accept that header from a web app on another site.
     *
     * @returns Configured axios instance
     * @example
     *   const ax = auth.getAxiosInstance();
     *   const response = await ax.get('https://www.wikidata.org/w/api.php?...');
     */
    getAxiosInstance(): AxiosInstance {
        const instance = axios.create({ headers: { 'User-Agent': this.userAgent } });

        instance.interceptors.request.use(async (config) => {
            const token = await this.getValidAccessToken();
            config.headers['Authorization'] = `Bearer ${token}`;
            config.params = { ...config.params, crossorigin: '' };
            return config;
        });

        return instance;
    }

    /**
     * Logs out by clearing all stored tokens and cache.
     *
     * @example
     *   auth.logout();
     */
    logout(): void {
        this.tokens = undefined;
        this.csrfTokenCache.clear();
    }

    /**
     * Returns whether the user currently has valid (non-expired) tokens stored.
     *
     * @returns `true` if authenticated
     * @example
     *   if (!auth.isAuthenticated) await auth.login();
     */
    get isAuthenticated(): boolean {
        if (!this.tokens) {
            return false;
        }

        const now = Math.floor(Date.now() / 1000);
        return now < this.tokens.expiresAt;
    }

    /**
     * Gets the user agent string
     *
     * @returns The user agent
     * @example
     *   const userAgent = auth.getUserAgent();
     */
    getUserAgent(): string {
        return this.userAgent;
    }
}
