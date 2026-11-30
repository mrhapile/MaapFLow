# API contracts

Endpoints verify the Supabase session. Project-scoped operations enforce membership, and write inputs are validated. Creation uses idempotency keys and draft updates use version checks.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/v1/captures/text` | Create typed or Wispr-source capture. |
| POST | `/api/v1/captures/audio` | Upload direct microphone capture for transcription. |
| GET | `/api/v1/captures/:id` | Get status and extraction candidates. |
| POST | `/api/v1/captures/:id/retry` | Retry a failed capture safely. |
| POST | `/api/v1/measurements` | Save draft / create revision. |
| POST | `/api/v1/measurements/:id/submit` | Submit confirmed revision. |
| POST | `/api/v1/reviews/:id/approve` | Approve eligible submitted revision. |
| POST | `/api/v1/reviews/:id/return` | Return with reason. |
| POST | `/api/v1/exports` | Generate approved-revision CSV snapshot. |

Return `401` unauthenticated, `403` unauthorised, `409` invalid state or idempotency conflict, and field-level `422` errors. Never accept client-provided role or calculation as authoritative.

## Implemented Phase 1 and Phase 2 routes

| Method | Route | Behavior |
|---|---|---|
| GET | `/api/v1/context` | Returns the signed-in user’s assigned projects and linked locations and BOQ items. |
| POST | `/api/v1/captures/text` | Saves typed or Wispr source, exact transcript, extraction candidates, and evidence. Pass the project IDs, source, transcript, and UUID idempotency key. |
| POST | `/api/v1/captures/audio` | Accepts multipart WAV with consent, assigned context IDs, and a UUID idempotency key. Returns a signed editable transcript preview or a correction transcript. A JSON request with the preview proof, reviewed text, and optional extraction opt-in saves the speech draft. |
| GET | `/api/v1/captures` | Lists the caller’s 30 most recent drafts. |
| GET | `/api/v1/captures/:id` | Returns the original transcript, version, server-calculated assessment, provenance, and confirmation state for a visible draft. |
| PATCH | `/api/v1/captures/:id` | Applies one validated correction or confirms the current draft. Requires the expected version and the assigned engineer owner. |

New text drafts are limited to 40 attempts per account per minute. Identical create retries return the original draft. Conflicting create keys or stale edit versions return `409`. Audio and extraction have separate per-user quotas. Missing provider configuration keeps the corresponding provider unavailable.

## Phase 3 and 4 routes

| Method | Route | Behavior |
|---|---|---|
| POST | `/api/v1/measurements/:captureId/submit` | Submit a confirmed draft by `version` and UUID `key`. An identical retry returns the same revision. |
| GET | `/api/v1/reviews?projectId=…` | Assigned reviewer queue, pending by default. Use `status=all` for all decisions and `page` for pagination. |
| GET | `/api/v1/reviews?projectId=…&captureId=…` | List visible snapshots, decisions, and audit events for one measurement. |
| POST | `/api/v1/reviews/:revisionId/approve` | Approve one pending revision. |
| POST | `/api/v1/reviews/:revisionId/return` | Return one pending revision with a trimmed `reason` of 1 to 1,000 characters. |
| GET | `/api/v1/exports?projectId=…` | Preview up to 1,000 approved revision rows for an assigned reviewer. |
| POST | `/api/v1/exports` | Store an immutable export. Pass project `id`, UUID `key`, and the ordered preview `ids`. An export attempt is limited to 10 per reviewer per minute. |
| GET | `/api/v1/exports/:id` | Download the saved snapshot as CSV. |

A stale draft, already decided revision, changed export preview, or reused key with different inputs produces `409`. An empty approved set produces an empty preview. Creating an export from an empty set produces `422`.
