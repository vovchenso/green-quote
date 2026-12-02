/** Only same-origin paths are allowed as post-login destinations (prevents open redirects). */
export function safeCallbackUrl(
  value: string | null | undefined,
  fallback = "/quotes/new",
): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
