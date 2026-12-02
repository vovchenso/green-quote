/** Browser-side helper for calling our JSON API: one place for headers, parsing and failures. */

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string[]>;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

const NETWORK_ERROR: ApiError = {
  code: "network_error",
  message: "Could not reach the server. Please try again.",
};

const UNEXPECTED_ERROR: ApiError = {
  code: "internal_error",
  message: "Something went wrong. Please try again.",
};

export async function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }

  // Proxies and crashed servers can answer with HTML; never let parsing throw at the caller.
  const payload: unknown = await response.json().catch(() => undefined);
  if (response.ok) return { ok: true, data: payload as T };

  const error = (payload as { error?: ApiError } | undefined)?.error;
  return { ok: false, error: error ?? UNEXPECTED_ERROR };
}
