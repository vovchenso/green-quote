# GreenQuote API reference

Base URL: `http://localhost:3000`. All bodies are JSON: requests with a body must send `Content-Type: application/json` and be at most 64 KB. Money is in **EUR**, rounded to cents. APR is a decimal fraction (`0.069` = 6.9%).

## Authentication

Endpoints marked **user** need a signed-in session. Auth.js sets the session as an HTTP-only cookie when you sign in through the UI or through `POST /api/auth/callback/credentials`.

**Admin** means the session user has the role `admin`. Authorization is enforced on the server, inside every handler.

## Errors

Every error uses the same shape:

```json
{ "error": { "code": "validation_error", "message": "Invalid input", "fields": { "systemSizeKw": ["Enter a number"] } } }
```

`fields` appears only on validation errors and maps each field to its messages.

| Status | `code` | When |
|---|---|---|
| 400 | `validation_error` | The body is not valid JSON, or fails validation |
| 401 | `unauthorized` | No session |
| 403 | `forbidden` | Signed in, but not allowed (e.g. `scope=all` as a non-admin) |
| 404 | `not_found` | The quote doesn't exist, or belongs to someone else |
| 409 | `conflict` | The email is already registered |
| 413 | `payload_too_large` | The body is over 64 KB |
| 415 | `unsupported_media_type` | The `Content-Type` is not `application/json` |
| 500 | `internal_error` | Unexpected error. Details are logged, never returned |

Any endpoint can return 500; the per-endpoint tables below list only the expected statuses.

Every response from the GreenQuote endpoints (not the Auth.js ones under `/api/auth/*` other than register) carries an `x-request-id` header. A request's own `x-request-id` is echoed back if it is 1–128 letters, digits, `_`, `.` or `-`; otherwise a new one is generated. The same id appears in the logs.

---

## `GET /api/health`

Public. Liveness check that also verifies the database connection.

| Status | Body |
|---|---|
| 200 | `{ "status": "ok", "db": "ok" }` |
| 503 | `{ "status": "degraded", "db": "down" }` |

## `POST /api/auth/register`

Public. Creates a regular user; the role is always `user`. Emails are stored lowercased.

```json
{ "fullName": "Ann Lee", "email": "ann@example.com", "password": "correct-horse" }
```

Rules:
- `fullName`: 1–120 characters.
- `email`: a valid email address, at most 254 characters.
- Text fields are trimmed, and may not contain NUL characters.
- `password`: at least 8 characters and at most 72 bytes (bcrypt's limit; accented or non-Latin characters take 2–4 bytes each).

| Status | Body |
|---|---|
| 201 | `{ "user": { "id": "…", "email": "ann@example.com", "fullName": "Ann Lee", "role": "user" } }` |
| 400 | Validation error |
| 409 | Email already registered |
| 413, 415 | Body too large, or not JSON |

## `/api/auth/*`

Auth.js endpoints: `GET /api/auth/csrf`, `POST /api/auth/callback/credentials` (form fields `csrfToken`, `email`, `password`), `GET /api/auth/session` and `POST /api/auth/signout`.

## `POST /api/quotes`

Requires a **user** session. Validates the input, prices it, stores it for the session user and returns the quote. A `userId` in the body is ignored.

```json
{
  "fullName": "Ann Lee",
  "email": "ann@example.com",
  "address": "1 Solar Street, Dublin",
  "monthlyConsumptionKwh": 450,
  "systemSizeKw": 6,
  "downPayment": 0
}
```

| Field | Rule |
|---|---|
| `fullName` | 1–120 characters |
| `email` | Valid email, at most 254 characters (a snapshot; may differ from the account email) |
| `address` | 5–300 characters |
| `monthlyConsumptionKwh` | Number, 0–100,000, at most 2 decimals |
| `systemSizeKw` | Number, > 0 and ≤ 100, at most 2 decimals. The system price must be at least €500 (0.42 kW) |
| `downPayment` | Optional number, ≥ 0, at most 2 decimals. Defaults to 0. It must leave **at least €500 to finance** (`systemPrice − downPayment ≥ 500`) |

Numbers must be JSON numbers; strings such as `"6"` are rejected. "At most 2 decimals" is exact: `6699.999999999999` is rejected, not rounded. Text fields are trimmed, and may not contain NUL characters.

**201** returns a `Quote`:

```json
{
  "id": "32d8b606-87cc-4b9f-9190-826e1aab89d3",
  "createdAt": "2026-12-02T17:15:00.000Z",
  "currency": "EUR",
  "input": {
    "fullName": "Ann Lee",
    "email": "ann@example.com",
    "address": "1 Solar Street, Dublin",
    "monthlyConsumptionKwh": 450,
    "systemSizeKw": 6,
    "downPayment": 0
  },
  "result": {
    "systemPrice": 7200,
    "principal": 7200,
    "riskBand": "A",
    "offers": [
      { "termYears": 5, "apr": 0.069, "principalUsed": 7200, "monthlyPayment": 142.23 },
      { "termYears": 10, "apr": 0.069, "principalUsed": 7200, "monthlyPayment": 83.23 },
      { "termYears": 15, "apr": 0.069, "principalUsed": 7200, "monthlyPayment": 64.31 }
    ]
  },
  "owner": { "name": "Ann Lee", "email": "ann@example.com" }
}
```

`owner` is the account that created the quote. `input.fullName` and `input.email` are what was typed on the form, and may differ.

Numbers outside JSON's finite range (e.g. `1e400`) are rejected with "Number is out of range".

Other responses: 400, 401, 413, 415.

### Pricing model

- `systemPrice = systemSizeKw × 1200`
- `principal = systemPrice − downPayment`
- **Risk band:**
  - **A** if consumption ≥ 400 kWh and size ≤ 6 kW
  - otherwise **B** if consumption ≥ 250 kWh
  - otherwise **C**
- **APR:** A 6.9%, B 8.9%, C 11.9%.
- **Monthly payment:** `P·r / (1 − (1 + r)^−n)`, where `r = APR / 12` and `n = years × 12`, rounded to cents.

## `GET /api/quotes`

Requires a **user** session. Lists quotes, newest first.

| Query | Meaning |
|---|---|
| *(none)* | The caller's own quotes |
| `scope=all` | **Admin only** (403 otherwise). All users' quotes |
| `scope=all&q=text` | Filters to quotes whose owner's name or email contains `text`, case-insensitive |

**200**:

```json
{
  "quotes": [
    {
      "id": "32d8b606-87cc-4b9f-9190-826e1aab89d3",
      "createdAt": "2026-12-02T17:15:00.000Z",
      "systemSizeKw": 6,
      "systemPrice": 7200,
      "riskBand": "A",
      "owner": { "name": "Ann Lee", "email": "ann@example.com" }
    }
  ]
}
```

## `GET /api/quotes/:id`

Requires a **user** session. Returns a `Quote` (the same shape as the `POST` response) to its owner or to an admin.

For anyone else, and for ids that don't exist or aren't valid UUIDs, it returns **404**. It never returns 403, so it doesn't reveal that the quote exists.

Other responses: 401.

## `GET /api/quotes/:id/pdf`

Requires a **user** session. Returns the quote as a one-page A4 PDF: system price, risk band and APR, down payment, amount financed, the three offers and the request details.

Access rules are the same as `GET /api/quotes/:id`: the owner or an admin gets the file; anyone else gets **404**.

| Header | Value |
|---|---|
| `content-type` | `application/pdf` |
| `content-disposition` | `attachment; filename="greenquote-quote-2026-12-02-32d8b606.pdf"` (date and the first 8 characters of the id) |
| `cache-control` | `private, no-store` |

Other responses: 401, 404 (JSON error bodies).
