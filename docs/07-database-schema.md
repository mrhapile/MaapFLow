# Database schema

## Core entities

| Entity | Purpose |
|---|---|
| users / memberships | Supabase identity mapped to organisation role. |
| projects / project_memberships | Project access boundary. |
| locations / boq_items / boq_revisions | Measurement context and versioned work item. |
| captures | Raw transcript, source, processing status, optional audio reference. |
| measurements / measurement_revisions | Draft and immutable submitted content. |
| field_evidence | Transcript phrase and extraction provenance per field. |
| review_events / audit_events | Approval and append-only activity history. |
| exports / export_lines | Traceable CSV snapshots. |

Store normalized Decimal values and canonical units, plus submitted snapshots of calculation inputs and ruleset version. Protect rows with organisation and project membership RLS; route handlers repeat authorisation checks.

Audio bytes are not a default database field. Store an object reference only if the retention policy permits it.

## Initial migration

`supabase/migrations/20261130150912_phase1_initial_schema.sql` creates projects, project memberships, locations, BOQ items, location-to-BOQ links, and captures with composite project-context constraints, idempotency uniqueness, indexes, and RLS. Capture inserts are limited to the authenticated engineer's own assigned project. Reviewers can read captures within assigned projects. No demo users or production fixture records are created. Both migrations are applied to the connected development project. Verification confirmed RLS enabled on all six public tables. The follow-up migration revokes API execution on the project RLS auto-enable event function and indexes composite foreign keys identified by Supabase advisors.

## Phase 2 capture drafts

The draft migration qualifies project policies, accepts speech-source captures, and adds source metadata, append-only correction evidence, confirmation intent, and a draft version. Authenticated engineers can edit correction inputs and confirmation intent only on their own assigned drafts. The original transcript and context are immutable after insertion. A trigger advances the version and clears confirmation on correction. The application assesses the evidence and calculates the exact quantity on the server.

A private quota table tracks capture and paid provider request windows per Auth user. Authenticated callers can consume their own quota through an invoker wrapper. The table itself is outside the Data API schema.

## Review and export migration

The Phase 3 and 4 migration uses the existing capture ID as the stable measurement identity. Each submission creates a numbered `measurement_revisions` row with its own ID, source, transcript, evidence, correction inputs, project context, normalized quantities, and ruleset. A capture row lock serializes submissions and review decisions. A return clears confirmation and advances the editable capture version. A single `review_events` decision and separate `audit_events` entries preserve the history without changing the submitted snapshot.

`exports` and ordered `export_lines` store each approved snapshot as selected at export time. The public RPC invokes a private transaction that checks authenticated identity and project membership. Reviewer access is limited to assigned projects. Engineers can read their own revision history. Saved exports are visible to their creators while they remain assigned reviewers. Direct application writes to history tables are denied and history rows reject updates and deletes.
