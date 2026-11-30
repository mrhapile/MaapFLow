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
