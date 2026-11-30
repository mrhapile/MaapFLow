# Implementation plan

This checklist is the phase-level build tracker for the approved MVP. Check an item only after its implementation and acceptance criteria are complete. Requirements and safety constraints in the other documents still apply.

## Phase 1 — Foundation & Voice Capture

- [ ] Initialise Next.js and TypeScript.
- [ ] Configure Supabase project.
- [ ] Create database migrations and seed data.
- [ ] Implement two-role authentication.
- [ ] Implement project, location and BOQ selection.
- [ ] Build unified capture interface.
- [ ] Integrate Wispr Flow dictation.
- [ ] Integrate direct speech API.
- [ ] Implement deterministic parser.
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
