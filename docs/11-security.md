# Security and access control

Supabase Auth establishes identity. MaapFlow membership records establish organisation role and project access. Supabase RLS protects database rows; Next.js handlers independently authorize every operation.

Role rules: engineers create and submit within assigned projects; reviewers can review assigned-project submissions but cannot approve their own work. Return requires a reason. Submitted revisions and audit events are append-only.

Keep secrets in server environment variables. Rate-limit sign-in, capture, and export endpoints. Validate audio content/size/duration before provider calls. Minimize captured personal data; redact secrets from logs. Define retention/deletion policy before storing audio.


## Phase 1 and Phase 2 verification

Live RLS checks cover project-isolated locations, BOQ visibility, linked context, engineer-only writes, reviewer read boundaries, immutable originals, append-only corrections, and private per-user request quotas. The app uses request-scoped Supabase sessions and the browser-safe publishable key. Provider keys stay server-side. Phase 2 accepts correction inputs and explicit confirmation intent, and calculates effective confirmation and volume on the server.

The quota table intentionally has RLS without public policies. Only its scoped function accesses the table. The hosted Supabase advisor also reported that leaked-password protection is disabled. See [Supabase password security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

## Review, export, and device drafts

The app and database both check the engineer owner or independent reviewer for writes. A submission rechecks the saved draft version, inspects explicit units, and calculates an exact volume inside the locked database transaction. Revision and export reads use RLS. CSV text that could start a spreadsheet formula is escaped before download.

IndexedDB stores an account-scoped transcript or pending correction in the current browser profile. Data stays on that device until the engineer syncs, discards the correction, or clears site storage. Use a trusted browser profile for project data. The offline store holds no microphone clips, provider credentials, or authentication tokens. Approval, submission, and export require a live authenticated request.
