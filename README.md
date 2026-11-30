# MaapFlow

MaapFlow is a voice-first web application for turning construction measurements into structured, human-reviewed, traceable billing-support records.

## v1.0 baseline

- Full-stack application: Next.js with TypeScript route handlers (modular monolith).
- Identity: Supabase Auth; application roles and project access are enforced server-side and by database RLS.
- Input: manual text, Wispr Flow dictation into an editable field, and direct in-app speech-to-text.
- Extraction: deterministic parser first, constrained LLM only when needed; calculations remain deterministic.
- Design: custom MaapFlow branding, implemented through semantic tokens after the brand assets are supplied.

## Product boundary

The MVP supports one measurement workflow: capture, clarify missing units, calculate, submit, independently review, and export approved records. It is not an ERP, legal certification system, or proof that physical work occurred.

## Documentation

Read the documents in numerical order in [`docs/`](docs/). The decision log is the authority when older material conflicts. Open blockers are listed in [`docs/16-decision-log.md`](docs/16-decision-log.md).

## Delivery status

Phase 1 application code is implemented and the initial schema is applied to the connected Supabase development project. The app uses the project publishable key locally, and all six public tables have RLS enabled. Test, lint, and typecheck status is tracked below; direct speech and LLM extraction remain disabled pending the decisions in the decision log.

## Local development

1. This checkout has the connected project URL and publishable key in ignored `.env.local`. For another environment, obtain its project URL and publishable key from Supabase; never use a secret/service-role key in this application.
2. The initial schema and security/index migrations are applied to the connected development project. For a new development project, apply the migrations under `supabase/migrations/` in filename order.
3. For local development only, create local Auth users (`engineer@maapflow.local` and `reviewer@maapflow.local`) and manually apply `supabase/seed.local.sql`. No credentials are included; never apply this fixture to production.
4. Install dependencies with `npm install`, then run `npm run dev`.

Direct speech transcription and LLM extraction are intentionally disabled. Wispr is supported as dictation into the editable transcript box; the app does not call a Wispr API. See the open blockers in `docs/16-decision-log.md`.

## Current implementation status

The Phase 1 app, parser, authenticated selection/capture endpoints, RLS migrations, and disabled provider boundaries are present. Lint, typecheck, 17 unit tests, and production build pass. The connected database has no Auth users, project memberships, or project/location/BOQ rows yet, so live sign-in and persisted capture still need the development accounts/context to be provisioned.
