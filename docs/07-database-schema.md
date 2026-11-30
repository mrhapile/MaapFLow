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
