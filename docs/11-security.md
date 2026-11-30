# Security and access control

Supabase Auth establishes identity. MaapFlow membership records establish organisation role and project access. Supabase RLS protects database rows; Next.js handlers independently authorize every operation.

Role rules: engineers create and submit within assigned projects; reviewers can review assigned-project submissions but cannot approve their own work. Return requires a reason. Submitted revisions and audit events are append-only.

Keep secrets in server environment variables. Rate-limit sign-in, capture, and export endpoints. Validate audio content/size/duration before provider calls. Minimize captured personal data; redact secrets from logs. Define retention/deletion policy before storing audio.
