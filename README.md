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

This package is documentation only. No application repository was available at packaging time, so no claims are made about implementation, integrations, or deployment.
