# Implementation plan

This checklist is the phase-level build tracker for the approved MVP. Check an item only after its implementation and acceptance criteria are complete. Requirements and safety constraints in the other documents still apply.

## Phase 1 — Foundation & Voice Capture

- [x] Initialise Next.js and TypeScript.
- [x] Configure Supabase project integration (connected URL/publishable key, session client, and hosted project).
- [x] Create repeatable database migrations and a local-only seed fixture.
- [x] Implement two-role authentication.
- [x] Implement project, location and BOQ selection.
- [x] Build unified capture interface.
- [x] Support Wispr Flow dictation through the editable transcript field (no Wispr API is assumed).
- [ ] Integrate direct speech API.
- [x] Implement deterministic parser.
- [ ] Implement constrained LLM extraction.
- [x] Validate and persist structured drafts.

## Phase 2 — Measurement Intelligence

- [x] Detect missing and ambiguous fields.
- [x] Implement targeted clarification.
- [x] Implement decimal.js quantity engine.
- [x] Implement unit conversion.
- [x] Implement manual corrections.
- [x] Implement spoken corrections.
- [x] Preserve field provenance.
- [x] Implement explicit confirmation.

## Phase 3 — Review & Accountability

- [ ] Implement immutable submission revisions.
- [ ] Build reviewer dashboard.
- [ ] Implement approval and return.
- [ ] Enforce independent reviewer permissions.
- [ ] Implement revision history.
- [ ] Implement append-only audit events.
- [ ] Test duplicate and stale requests.

## Phase 4 — Export & Reliability

- [ ] Implement approved measurement filtering.
- [ ] Build CSV export preview.
- [ ] Generate immutable export snapshots.
- [ ] Implement IndexedDB persistence.
- [ ] Implement draft recovery.
- [ ] Implement synchronisation and conflict handling.
- [ ] Complete end-to-end testing.
- [ ] Prepare deployment and demonstration.

## Sequencing and dependencies

- Start with the typed/Wispr text path. Wispr is dictation into an editable field; it is not assumed to have a direct product API.
- Direct speech requires consent, a validated recording, and a configured server-side speech key. Complete a real provider smoke test before closing acceptance.
- LLM extraction requires a configured server-side key, a budgeted API project, and per-capture opt-in. Complete a real provider smoke test before closing acceptance.
- Use deterministic validation and Decimal calculations; extraction proposes fields and never authorizes or approves a measurement. Preserve raw transcript, source metadata, and per-field evidence. Never infer a missing unit.
- Enforce identity, role, project membership, and independent review on the server and through database RLS. Submitted revisions and audit events are append-only; only approved revisions can be exported.
- Use the limits, display rounding, and ruleset version in ADR-011.
- Each phase must satisfy the relevant acceptance criteria in `13-testing.md`. Add tests with each behavior change and update affected documentation.

## Phase 1 and Phase 2 verification status

Phase 1 authentication, project-context selection, and draft persistence passed signed-in verification in Chrome against the development Supabase project. Both provider adapters have automated fixture coverage. Live OpenAI speech and LLM acceptance remain open pending configured server-side credentials and provider smoke tests.

All eight Phase 2 items are implemented. The live engineer workflow verified a missing-unit prompt, manual correction, exact volume, explicit confirmation, draft reload, original transcript preservation, and confirmation invalidation after applying a spoken correction transcript. The reviewer signed in and could not create a capture. The hosted database permission suite also verifies cross-project isolation, reviewer restrictions, version checks, and correction history. See [Testing and acceptance criteria](13-testing.md).

## Phase 3 and Phase 4 verification status

The repository contains the workflow migration, engineer and reviewer UI, decision history, approved CSV snapshots, IndexedDB recovery, and release tests. Keep the acceptance boxes open until the migration and role-separated workflow tests pass against an isolated development database. The browser saves typed and Wispr input and a pending correction. After a full page reload, a live sign-in or session is required to reopen the workspace and recover local data.
