# Implementation plan

This checklist is the phase-level build tracker for the approved MVP. Check an item only after its implementation and acceptance criteria are complete. Requirements and safety constraints in the other documents still apply.

## Phase 1 — Foundation & Voice Capture

- [x] Initialise Next.js and TypeScript.
- [x] Configure Supabase project integration (connected URL/publishable key, session client, and hosted project).
- [x] Create repeatable database migrations and a local-only seed fixture.
- [ ] Implement two-role authentication.
- [ ] Implement project, location and BOQ selection.
- [x] Build unified capture interface.
- [x] Support Wispr Flow dictation through the editable transcript field (no Wispr API is assumed).
- [ ] Integrate direct speech API.
- [x] Implement deterministic parser.
- [ ] Implement constrained LLM extraction.
- [ ] Validate and persist structured drafts.

## Phase 2 — Measurement Intelligence

- [ ] Detect missing and ambiguous fields.
- [ ] Implement targeted clarification.
- [ ] Implement decimal.js quantity engine.
- [ ] Implement unit conversion.
- [ ] Implement manual corrections.
- [ ] Implement spoken corrections.
- [ ] Preserve field provenance.
- [ ] Implement explicit confirmation.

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
- Direct speech API work is blocked until the provider, consent wording, audio-retention/deletion policy, upload limits, and supported formats/languages are decided (B01–B02 in `16-decision-log.md`).
- LLM extraction work is blocked on the provider/model, data-handling approach, and budget decision (B03). Until then, implement the adapter boundary and deterministic parser without sending data to an unapproved provider.
- Use deterministic validation and Decimal calculations; extraction proposes fields and never authorizes or approves a measurement. Preserve raw transcript, source metadata, and per-field evidence. Never infer a missing unit.
- Enforce identity, role, project membership, and independent review on the server and through database RLS. Submitted revisions and audit events are append-only; only approved revisions can be exported.
- Close unit, rounding, sensible-limit, and ruleset-version decisions (B06) before finalizing calculation acceptance criteria.
- Each phase must satisfy the relevant acceptance criteria in `13-testing.md`. Add tests with each behavior change and update affected documentation.

## Phase 1 implementation status (2026-11-30)

Implemented and verified in source: Next.js/TypeScript scaffold, connected Supabase SSR/PostgREST project configuration, sign-in UI and membership-derived roles, context and capture routes, responsive capture interface, Wispr-compatible editable transcript, parser with explicit evidence/missing-unit/conflict behavior, Zod validation, and a tested draft service. Two migrations are applied to the connected Supabase project; RLS is enabled on all six public tables. Security advisors are clear. Supabase has no Auth users, memberships, or project/location/BOQ rows yet, so live auth/context/persistence cannot complete its acceptance flow. npm run lint, npm run typecheck, npm test (17 tests), and npm run build all pass. A local HTTP smoke test could not bind a port in this execution environment (EPERM).

Blocked or incomplete: provision engineer/reviewer Auth users, project memberships, and a development project/location/BOQ; verify the signed-in end-to-end capture flow; decide speech provider and audio policy (B01–B02); decide LLM provider/model, data handling, and budget (B03). The local SQL fixture creates an Orchid Tower demo project only when manually applied to a local development database after the named local test users are created; never apply it to production.
