/**
 * Redacts sensitive information from headers
 *
 * @param headers The headers to redact
 * @returns The redacted headers
 * @example
 *   const headers = {
 *      'Authorization': 'Bearer token123',
 *      'Content-Type': 'application/json',
 *      'Cookie': 'sessionid=abc123'
 *  };
 *  const redacted = redactHeaders(headers);
 *  // redacted = {
 *     'Authorization': '[REDACTED]',
 *     'Content-Type': 'application/json',
 *     'Cookie': '[REDACTED]'
 *  };
 */
export function redactHeaders(headers: Record<string, string>): Record<string, string> {
    const redacted = { ...headers };
    const sensitiveKeys = new Set(['authorization', 'cookie', 'set-cookie']);

    for (const key of Object.keys(redacted)) {
        if (sensitiveKeys.has(key.toLowerCase())) {
            redacted[key] = '[REDACTED]';
        }
    }

    return redacted;
}

/**
 * Calculates jittered delay for exponential backoff
 *
 * @param attempt The attempt number (0-indexed)
 * @param baseDelay Base delay in milliseconds
 * @param maxDelay Maximum delay in milliseconds
 * @param jitter Whether to add jitter
 * @returns The calculated delay in milliseconds
 * @example
 *   const delay = calculateBackoffDelay(3, 1000, 30000, true);
 *  // delay could be around 8000 ms with jitter
 */
export function calculateBackoffDelay(
    attempt: number,
    baseDelay: number,
    maxDelay: number,
    jitter = true
): number {
    const exponentialDelay = baseDelay * (2 ** attempt);
    const cappedDelay = Math.min(exponentialDelay, maxDelay);

    if (!jitter) {
        return cappedDelay;
    }

    // Add random jitter: ±25% of the delay
    const jitterAmount = cappedDelay * 0.25;
    // eslint-disable-next-line sonarjs/pseudo-random -- jitter for retry delays is non-cryptographic
    const jitterValue = (Math.random() - 0.5) * 2 * jitterAmount;
    return Math.max(0, cappedDelay + jitterValue);
}

/**
 * Parses Retry-After header value
 *
 * @param retryAfter The Retry-After header value (either seconds or HTTP date)
 * @returns Delay in seconds, or undefined if invalid
 * @example
 *  const delay = parseRetryAfter('120'); // 120
 */
export function parseRetryAfter(retryAfter: string | undefined): number | undefined {
    if (!retryAfter) {
        return undefined;
    }

    // Try to parse as number (delay-seconds)
    const delaySeconds = Number.parseInt(retryAfter, 10);
    if (!Number.isNaN(delaySeconds)) {
        return delaySeconds;
    }

    // Try to parse as HTTP-date
    const retryDate = new Date(retryAfter);
    if (!Number.isNaN(retryDate.getTime())) {
        const delayMs = retryDate.getTime() - Date.now();
        return Math.max(0, Math.ceil(delayMs / 1000));
    }

    return undefined;
}

/**
 * Reads the Retry-After header from response headers, ignoring the case of the header name.
 *
 * @param headers The response headers (a plain object or AxiosHeaders)
 * @returns Delay in seconds, or undefined if the header is missing, not a single value, or invalid
 * @example
 *  const delay = retryAfterFromHeaders({ 'Retry-After': '7' }); // 7
 */
export function retryAfterFromHeaders(headers: unknown): number | undefined {
    if (typeof headers !== 'object' || headers === null) {
        return undefined;
    }
    const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === 'retry-after');
    const value: unknown = entry?.[1];
    if (typeof value === 'number') {
        return parseRetryAfter(String(value));
    }
    return typeof value === 'string' ? parseRetryAfter(value) : undefined;
}
