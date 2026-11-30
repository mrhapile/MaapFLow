# Security and access control

Supabase Auth establishes identity. MaapFlow membership records establish organisation role and project access. Supabase RLS protects database rows; Next.js handlers independently authorize every operation.

Role rules: engineers create and submit within assigned projects; reviewers can review assigned-project submissions but cannot approve their own work. Return requires a reason. Submitted revisions and audit events are append-only.

Keep secrets in server environment variables. Rate-limit sign-in, capture, and export endpoints. Validate audio content/size/duration before provider calls. Minimize captured personal data; redact secrets from logs. Define retention/deletion policy before storing audio.


## Phase 1 verification

The connected database has RLS enabled on all six public tables. The schema grants only authenticated access, with capture insert additionally constrained by an engineer-membership policy. The project publishable key is stored in ignored .env.local; no secret/service-role key is used by the app. The Supabase security advisor reported no findings after API execute privileges were revoked from the project RLS event-trigger function. Authenticated end-to-end policy behavior still needs verification after accounts and membership fixtures are provisioned.
