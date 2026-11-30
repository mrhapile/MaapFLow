# API contracts

All endpoints require Supabase session verification, project membership, Zod validation, and an idempotency key for state-changing requests.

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

## Implemented Phase 1 routes

- `GET /api/v1/context` returns only projects, locations, and linked BOQ items visible through the authenticated user's project memberships.
- `POST /api/v1/captures/text` accepts `projectId`, `locationId`, `boqItemId`, source (`typed` or `wispr`), transcript, and UUID idempotency key. It verifies the session, engineer role, project membership, and context linkage on the server; it persists the exact transcript with deterministic candidate extraction and evidence.

Both routes fail closed when Supabase configuration is missing. The audio route and LLM network adapter are not enabled while their blockers remain unresolved. The route uses the user's Supabase session and RLS, never a service-role credential.
