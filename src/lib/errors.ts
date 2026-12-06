/** Errors that carry their HTTP meaning; route handlers turn them into JSON responses. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(fields: Record<string, string[]> = {}, message = "Invalid input") {
    super(400, "validation_error", message, fields);
  }
}

export class UnauthorizedError extends AppError {
  constructor() {
    super(401, "unauthorized", "Authentication required");
  }
}

export class ForbiddenError extends AppError {
  constructor() {
    super(403, "forbidden", "Not allowed");
  }
}

export class NotFoundError extends AppError {
  constructor() {
    super(404, "not_found", "Not found");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "conflict", message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor() {
    super(413, "payload_too_large", "Request body is too large");
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor() {
    super(415, "unsupported_media_type", "Content-Type must be application/json");
  }
}
