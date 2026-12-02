const INTERNAL_ORIGIN = "http://internal.invalid";

/**
 * Only same-origin paths are allowed as post-login destinations (prevents open redirects).
 * The value is resolved the way a browser would — which strips tabs/newlines and treats "\" as "/" —
 * so tricks like "/\t/evil.com" are caught by comparing origins.
 */
export function safeCallbackUrl(
  value: string | null | undefined,
  fallback = "/quotes/new",
): string {
  if (!value?.startsWith("/")) return fallback;

  const url = new URL(value, INTERNAL_ORIGIN);
  if (url.origin !== INTERNAL_ORIGIN) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
