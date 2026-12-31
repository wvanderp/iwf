import axios, { AxiosError, AxiosResponse } from 'axios';

import {
    APIError, explainAPIError, findErrorCode, IWFError, mapAPIError, NetworkError, NotLoggedInError,
    PermissionDeniedError, RateLimitedError
} from '../../auth/errors';
import { retryAfterFromHeaders } from '../../auth/utilities';
import isBrowser from '../isBrowser';

/** The error in a response of the MediaWiki API. */
export interface APIErrorResponse {
    error?: { code?: string; messages?: { name: string }[] };
}

/**
 * Describes why there was no response.
 *
 * @private
 * @param action What was tried.
 * @param code The code of Axios or Node, such as `ECONNREFUSED`.
 * @returns The error.
 * @example
 *     throw createNetworkError('Requesting Q42', 'ERR_NETWORK');
 */
function createNetworkError(action: string, code = ''): NetworkError {
    // A custom HTTP client can put anything in the code, including credentials
    const networkCode = /^[A-Z][A-Z_]+$/.test(code) ? code : undefined;
    const reason = networkCode ? ` (${networkCode})` : '';
    const hint = networkCode === 'ERR_NETWORK' && isBrowser()
        ? ' The browser may have blocked it, because the server does not allow requests from your web app (CORS).'
        : '';
    return new NetworkError(`${action} failed without a response${reason}.${hint}`, { networkCode });
}

/**
 * Turns an Axios error into an error of iwf.
 *
 * The Axios error is not attached, because it contains the request with its credentials.
 *
 * @private
 * @param error The Axios error.
 * @param action What was tried, as the start of a sentence.
 * @returns The error. Its details have the HTTP `status`, or the `networkCode` when there was no response.
 * @example
 *     throw mapAxiosError(error, 'Requesting Q42');
 */
export function mapAxiosError({ response, code }: AxiosError, action: string): IWFError {
    if (!response) return createNetworkError(action, code);

    const { status } = response;
    const message = `${action} failed with HTTP ${status}.`;

    if (status === 401) return new NotLoggedInError(message, { status });
    if (status === 403) return new PermissionDeniedError(message, { status });
    if (status === 429) {
        return new RateLimitedError(message, retryAfterFromHeaders(response.headers), { status });
    }
    // The same request can work later when the server has a problem, but not when it refused the request
    return status >= 500 ? new NetworkError(message, { status }) : new APIError(message, undefined, { status });
}

/**
 * Sends a request, and throws errors of iwf instead of Axios.
 *
 * @private
 * @param action What is tried, as the start of a sentence.
 * @param send Sends the request.
 * @throws {IWFError} If the request fails. Errors that do not come from Axios stay the same.
 * @returns The response.
 * @example
 *     const { data } = await callServer('Requesting Q42', () => axios.get(url));
 */
export default async function callServer<T>(action: string, send: () => Promise<T>): Promise<T> {
    try {
        return await send();
    } catch (error) {
        throw axios.isAxiosError(error) ? mapAxiosError(error, action) : error;
    }
}

/**
 * Throws the error that the MediaWiki API reports in a successful response.
 *
 * @private
 * @param response The response. Its data can be anything if the server does not behave.
 * @param message What was rejected. An explanation is added for known errors. Texts of the API are not used, because they may repeat credentials.
 * @throws {IWFError} If the API reports an error.
 * @example
 *     throwAPIError(response, 'The upload was rejected by the API.');
 */
export function throwAPIError(
    { data, headers }: Pick<AxiosResponse<APIErrorResponse | undefined>, 'data' | 'headers'>,
    message: string
): void {
    const { code, messages } = data?.error ?? {};
    if (typeof code !== 'string') return;

    const reason = findErrorCode({ code, messages });
    throw mapAPIError(reason, explainAPIError(message, reason), undefined, retryAfterFromHeaders(headers));
}
