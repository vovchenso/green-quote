import "server-only";
import type { z } from "zod";
import {
  AppError,
  PayloadTooLargeError,
  UnsupportedMediaTypeError,
  ValidationError,
} from "@/lib/errors";
import { logger } from "@/lib/logger";
import { fieldErrors } from "@/lib/validation";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function errorResponse(error: AppError): Response {
  const { code, message, fields } = error;
  const hasFields = fields && Object.keys(fields).length > 0;
  return json({ error: hasFields ? { code, message, fields } : { code, message } }, error.status);
}

/** Far above any valid request body; anything bigger is rejected before it is parsed. */
const MAX_BODY_BYTES = 64 * 1024;

/**
 * Reads a JSON body and validates it. Requiring application/json also blocks cross-site form
 * posts, which can only send form or text content types.
 */
export async function parseJson<S extends z.ZodType>(
  req: Request,
  schema: S,
): Promise<z.output<S>> {
  const mediaType = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") throw new UnsupportedMediaTypeError();
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) {
    throw new PayloadTooLargeError();
  }

  // content-length can be missing (chunked uploads), so check the bytes actually read too.
  const bytes = await req.arrayBuffer();
  if (bytes.byteLength > MAX_BODY_BYTES) throw new PayloadTooLargeError();

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ValidationError({}, "Request body must be valid JSON");
  }

  const result = schema.safeParse(body);
  if (!result.success) throw new ValidationError(fieldErrors(result.error));
  return result.data;
}

/**
 * Wraps a route handler with request/response logging and error mapping:
 * AppError → its status and JSON body, anything else → 500 without internal details.
 */
export function withLogging<C>(
  handler: (req: Request, ctx: C) => Promise<Response>,
): (req: Request, ctx: C) => Promise<Response> {
  return async (req, ctx) => {
    const requestId = clientRequestId(req) ?? crypto.randomUUID();
    const log = logger.child({ requestId, method: req.method, path: new URL(req.url).pathname });
    const startedAt = performance.now();
    log.debug("request.start");

    let response: Response;
    try {
      response = await handler(req, ctx);
    } catch (error) {
      if (error instanceof AppError) {
        response = errorResponse(error);
      } else {
        log.error({ err: error }, "request.error");
        response = json(
          { error: { code: "internal_error", message: "Something went wrong" } },
          500,
        );
      }
    }

    response.headers.set("x-request-id", requestId);
    log.info(
      { status: response.status, durationMs: Math.round(performance.now() - startedAt) },
      "request.end",
    );
    return response;
  };
}

/** Reuses a caller's x-request-id only if it looks like an id, so logs can't be flooded or spoofed. */
function clientRequestId(req: Request): string | undefined {
  const value = req.headers.get("x-request-id");
  return value && /^[\w.-]{1,128}$/.test(value) ? value : undefined;
}
