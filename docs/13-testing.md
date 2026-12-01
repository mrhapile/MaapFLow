# Testing and acceptance criteria

Use Vitest for units/services and Playwright for role-separated end-to-end flows. Use fixtures for audio/transcripts and a fake adapter in automated tests; never require live paid providers in CI.

## Evidence status (1 December 2026)

| Check | Result | Limit |
|---|---|---|
| `npm test` | 45 tests passed in 12 files. | Unit/contract tests use fixtures and mocked provider calls. |
| `npm run typecheck` | Passed. | Does not validate deployed behavior. |
| Signed-in Phase 1/2 walkthrough | Engineer captured, clarified, confirmed, reopened, corrected; reviewer was denied capture. | This is a prior manual development-browser check, not the full Phase 3/4 suite. |
| Phase 3/4 SQL permission suite | Test file exists. | Pending application of workflow migration and execution against an isolated development database. |
| Signed-in Phase 3/4 Playwright suite | Scenarios exist. | Prior run blocked by local port binding; full run remains pending. |
| Credential-free demo | Demo logic and browser scenarios exist. | In-memory synthetic actors do not prove authenticated authorization. |
| Live speech and LLM | Adapter contract tests pass with mocks. | Live provider smoke tests pending configuration and budget. |

The [functional matrix](04-functional-requirements.md) links each requirement to its implementation and evidence. Do not promote a defined test scenario to a passed test.

Must cover: role and project denial; text/Wispr/audio capture contracts; English/Hinglish extraction; missing-unit prompt; conversion and Decimal volume; corrections/revision immutability; independent approval; return reason; export filtering; offline recovery; duplicate submissions; RLS/handler access denial; accessibility of status and controls.

Release gate: the complete authenticated engineer-to-approved-CSV path passes against a migrated database, blocked states cannot bypass review, and no demo fixture appears in production configuration.

## Phase 1 and Phase 2 verification

- Vitest covers parser evidence and missing units, request validation, role/context authorization, capture idempotency, provider requests with mocked responses, WAV byte and duration limits, corrections, provenance, confirmation checks, and exact Decimal calculations.
- The hosted development permission suite uses both fixture identities and rolls back its writes. It covers assigned and unassigned context, unlinked location/BOQ denial, engineer insert, reviewer denial, transcript and correction immutability, stale updates, confirmation invalidation, and quota scoping.
- The Playwright suite covers engineer sign-in, Wispr-source draft creation, missing-unit clarification, confirmation, reload, spoken correction, and reviewer capture denial. The production-build suite could not start its own HTTP server in this execution session. The signed-in workflow was verified directly in Chrome on the running development server after separating the dev and production output directories. The engineer saved and reopened a Wispr-source draft, resolved a missing unit, confirmed 6.525 m³, then applied a spoken correction transcript and saw confirmation clear. The reviewer signed in and was blocked from creating captures.
- Live OpenAI speech and LLM smoke tests require a configured API project. Automated tests use fixtures and mocked network calls.

Run unit, lint, type, build, and browser checks as documented in [README](../README.md).

## Phase 3 and 4 verification

`supabase/tests/phase3_phase4_workflow.sql` verifies the workflow with fixture identities and rolls back its writes. It covers exact snapshot values, confirmation and unit requirements, immutable history, duplicate and stale submission and review attempts, cross-project denial, return and resubmit, and export access and filtering.

The Playwright suite includes two concurrent review decisions, revision history, approved CSV download, and IndexedDB recovery after a network interruption. Run it against a migrated development database using the isolated fixtures. The CSV unit test checks exact numeric text and escaping.

## UI redesign coverage

The Playwright demo suite follows the split sign-in screen through setup, missing-unit clarification, submission receipt, reviewer queue, return dialog, side-by-side revision history, and approved CSV download. It also checks Escape and focus restoration in the return dialog and verifies that sign-in, capture, and the horizontally scrollable queue fit a narrow phone. The signed-in suite follows the redesigned setup and recovery screens against the isolated development fixtures.
