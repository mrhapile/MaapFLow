# Testing and acceptance criteria

Use Vitest for units/services and Playwright for role-separated end-to-end flows. Use fixtures for audio/transcripts and a fake adapter in automated tests; never require live paid providers in CI.

Must cover: role and project denial; text/Wispr/audio capture contracts; English/Hinglish extraction; missing-unit prompt; conversion and Decimal volume; corrections/revision immutability; independent approval; return reason; export filtering; offline recovery; duplicate submissions; RLS/handler access denial; accessibility of status and controls.

Release gate: the complete engineer-to-approved-CSV path passes, blocked states cannot bypass review, and no demo fixture appears in production configuration.

The scaffold uses Vitest for deterministic parser, request-schema, and provider-boundary tests. Once dependencies are installed, run `npm test`. Live Supabase RLS and persistence still require a configured development project; CI should use a local/fake Supabase boundary and must not require live paid speech or LLM providers.


## Phase 1 verification (2026-11-30)

npm run lint, npm run typecheck, npm test (17 unit tests), and npm run build pass. Unit tests cover parser evidence/units/conflicts, request validation, capture role/context decisions, injected-store draft persistence/idempotency, and disabled provider schemas. The hosted project reports RLS enabled for every Phase 1 table and no security advisor findings. A live authenticated workflow is not yet verified because the connected project has zero Auth users, memberships, and project context records. The local HTTP smoke test could not bind a port in this execution environment.
