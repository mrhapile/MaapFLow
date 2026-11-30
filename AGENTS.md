# MaapFlow agent instructions

Follow `docs/16-decision-log.md` when requirements conflict. Do not broaden MVP scope without a recorded decision.

- Preserve raw transcript and source metadata. Never silently assume a missing unit.
- AI may propose fields; deterministic code validates units and calculates quantities.
- A site engineer cannot approve their own submission. Submitted revisions are immutable.
- Enforce authentication, role, and project membership on the server; UI controls are not security.
- Keep provider credentials server-side. Do not log audio, tokens, or secrets.
- Only approved revisions may be exported. Demo fixtures must never be exposed in production.
- Add tests with every behavior change and update the affected Markdown document.

Before building direct audio capture, resolve the speech provider, consent wording, audio-retention policy, and upload limits.
