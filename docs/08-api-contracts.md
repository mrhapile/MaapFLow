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
