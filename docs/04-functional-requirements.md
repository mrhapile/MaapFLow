# Functional requirements and evidence

This matrix gives each MVP requirement a code and test entry point. **Implemented** means code exists; it does not imply the full authenticated release path has passed. Status and blockers are detailed in [testing](13-testing.md) and [implementation](14-implementation-plan.md).

| ID | Requirement | Phase | Implementation | Evidence / acceptance status |
|---|---|---:|---|---|
| FR-01 | Authenticate engineer and reviewer from project membership. | 1 | `lib/supabase/server.ts`, `lib/server/capture-access.ts`, database RLS | Signed-in engineer/reviewer capture boundary checked; `tests/e2e/capture.spec.ts` defines further coverage. |
| FR-02 | Select only permitted project, location, and BOQ item. | 1 | `app/api/v1/context/route.ts`, capture handlers, linked-context constraints | Hosted Phase 1/2 permission checks and `tests/capture-access.test.ts`. |
| FR-03 | Accept typed/Wispr text and optional direct audio. | 1 | `app/api/v1/captures/text/route.ts`, `audio/route.ts`, `app/workspace/microphone.tsx` | Text flow checked in signed-in browser; WAV/provider contract mocked in `tests/providers.test.ts`; live speech smoke test open. |
| FR-04 | Extract candidate dimensions with original source evidence. | 1 | `lib/measurement/parser.ts`, `extract.ts`, `lib/providers/llm.ts` | `tests/parser.test.ts`, `extract.test.ts`; live LLM smoke test open. |
| FR-05 | Ask about missing or ambiguous critical fields. | 2 | `lib/measurement/intelligence.ts`, workspace clarification UI | `tests/intelligence.test.ts` and signed-in missing-unit flow. |
| FR-06 | Calculate exact volume from validated, normalized units. | 2 | `lib/measurement/intelligence.ts`, `lib/measurement/capture-service.ts` | Decimal and conversion tests; signed-in `6.525 m³` check. |
| FR-07 | Keep original input while applying manual or spoken corrections. | 2 | capture PATCH route, correction history, workspace UI | `tests/capture-service.test.ts`, `intelligence.test.ts`; signed-in correction cleared confirmation. |
| FR-08 | Submit an explicitly confirmed immutable revision. | 3 | `app/api/v1/measurements/[id]/submit/route.ts`, workflow migration | `tests/submission-route.test.ts`; SQL workflow suite and signed-in release flow pending. |
| FR-09 | Independent reviewer approves or returns with a reason. | 3 | `app/api/v1/reviews/[id]/[decision]/route.ts`, workflow migration | Demo and SQL/Playwright scenarios defined; hosted Phase 3/4 acceptance pending. |
| FR-10 | Record revision and audit history. | 3 | workflow migration, review history UI | SQL workflow suite and signed-in release flow pending. |
| FR-11 | Export approved revision snapshots to CSV. | 4 | export routes, `lib/measurement/csv.ts`, workflow migration | `tests/csv.test.ts`, demo flow; signed-in end-to-end acceptance pending. |
| FR-12 | Recover locally saved drafts after connectivity loss. | 4 | `app/workspace/offline-drafts.ts`, workspace recovery UI | Playwright scenario defined; authenticated end-to-end acceptance pending. |

For every operation, validate input and authorization on the server. AI proposals cannot supply an implicit unit, calculate an authoritative quantity, confirm a measurement, or approve a revision. Where the matrix says *pending*, do not claim release acceptance on the basis of code presence or a synthetic demo.
