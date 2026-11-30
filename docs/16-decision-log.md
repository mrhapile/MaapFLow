# Decision log and open blockers

## Confirmed decisions

| ID | Decision |
|---|---|
| ADR-001 | Four-phase MVP: capture, intelligence, review, reliability/export. |
| ADR-002 | Next.js TypeScript modular monolith is the backend and frontend. |
| ADR-003 | Supabase Auth handles identity; memberships handle roles and project permissions. |
| ADR-004 | Hybrid extraction: deterministic parser plus constrained LLM fallback. |
| ADR-005 | Support Wispr dictation and a direct speech API through one pipeline. |
| ADR-006 | Custom MaapFlow branding; semantic tokens until assets are approved. |
| ADR-007 | Decimal arithmetic, immutable submitted revisions, independent approval, CSV export. |

## Reconciled conflicts

Earlier FastAPI/Python proposals are superseded by ADR-002. Earlier Wispr-only wording is superseded by ADR-005. Earlier suggested industrial palette is superseded by ADR-006. No proposal authorizes AI to approve or certify work.

## Open blockers

| ID | Blocker | Why it matters |
|---|---|---|
| B01 | Direct speech provider and API access | Direct microphone path cannot be built or costed. |
| B02 | Audio consent, retention, deletion, formats, limits | Required before audio storage/processing. |
| B03 | LLM provider/model, data handling, budget | Determines accuracy, privacy, and operating cost. |
| B04 | Supabase project, RLS policy review, seed accounts | Required for secure implementation. |
| B05 | Custom brand assets/tokens | Blocks final visual approval. |
| B06 | Rounding, sensible limits, and ruleset version | Needed for unambiguous quantity acceptance. |
| B07 | Hosting and hackathon constraints | Determines deployment and permitted services. |

No blocker permits a silent fallback or a misleading demo claim.
