# Decision log and open blockers

## Confirmed decisions

| ID | Decision |
|---|---|
| ADR-001 | Four-phase MVP: capture, intelligence, review, reliability/export. |
| ADR-002 | Next.js TypeScript modular monolith is the backend and frontend. |
| ADR-003 | Supabase Auth handles identity; memberships handle roles and project permissions. |
| ADR-004 | Hybrid extraction: deterministic parser plus constrained LLM fallback. |
| ADR-005 | Support Wispr dictation and a direct speech API through one pipeline. |
| ADR-006 | Custom MaapFlow branding; semantic tokens until assets are approved. |
| ADR-007 | Decimal arithmetic, immutable submitted revisions, independent approval, CSV export. |
| ADR-008 | Phase 1 authenticated database access uses request-scoped Supabase SSR/PostgREST clients so the caller JWT is evaluated by RLS; Drizzle is not part of the MVP request path. |

| ADR-009 | Direct speech uses OpenAI file transcription with gpt-transcribe. Require explicit consent before each recording. English and Hinglish are supported targets. Record up to 30 seconds in the browser and accept up to 2 MiB of 16 kHz mono PCM WAV. The browser converts its WebM/Opus or MP4 recording before upload. MaapFlow sends the recording for transcription and does not persist audio. Provider handling follows the API project’s data controls. |
| ADR-010 | Constrained extraction uses OpenAI gpt-4o-mini with strict structured output, one request per opted-in unresolved capture, a 10,000-character transcript limit, and a 350-token response cap. Configure live adapters only in an approved API project with an operator-set budget. Default both providers to off. |
| ADR-011 | Ruleset rcc-slab-v1 supports m, cm, mm, ft, and in. Require positive values with up to 12 integer and 12 fractional digits, lengths and widths up to 1,000 m, and thickness up to 10 m. Store entered inputs and provenance. Return exact volume with separate display rounding to three decimal places, half up. |
| ADR-012 | The hackathon Compose launcher opts in to a credential-free Riverside Tower demo. The login page links to the isolated demo in Next.js development mode, even when Supabase is configured. A production build requires the `MAAPFLOW_DEMO=1` runtime flag and absent Supabase configuration. It uses synthetic state in browser memory and reuses deterministic parsing, validation, and approved CSV formatting. The Engineer and Reviewer selector simulates two separate actors within the demo. |

## Reconciled conflicts

Earlier FastAPI/Python proposals are superseded by ADR-002. Earlier Wispr-only wording is superseded by ADR-005. Earlier suggested industrial palette is superseded by ADR-006. No proposal authorizes AI to approve or certify work.

## Blocker status

Implemented code and a credential-free synthetic demo do not close the hosted release checks. See [testing](13-testing.md) for the evidence status as of 1 December 2026. Documentation changes clarify status and do not expand the four-phase MVP or create a new product decision.

| ID | Blocker | Why it matters |
|---|---|---|
| B01 | Enable and smoke-test live speech | ADR-009 records the provider and recording policy. A server-side API key and a successful live test are pending. |
| B02 | Closed by ADR-009 | Explicit consent, audio handling, format, duration, and upload limits are specified. |
| B03 | Enable and smoke-test live LLM extraction | ADR-010 records the model and request limits. Configure the API project budget and server-side key before a live test. |
| B04 | Closed by signed-in browser verification | Both test users signed in. The engineer saved, confirmed, and reopened a draft. The reviewer could not create a capture. |
| B05 | Custom brand assets/tokens | Blocks final visual approval. |
| B06 | Closed by ADR-011 | The ruleset defines supported units, input limits, and display rounding. |
| B07 | Hosting and hackathon constraints | Determines deployment and permitted services. |


No blocker permits a silent fallback or a misleading demo claim.
