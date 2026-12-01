# System architecture

MaapFlow is a Next.js TypeScript modular monolith: React UI and server route handlers in one deployable application. Supabase Auth provides identity; project memberships and PostgreSQL RLS constrain access. Route handlers use request-scoped Supabase clients so database policies evaluate the caller's JWT. Drizzle is not in the MVP request path (ADR-008).

```text
Browser UI / optional Wispr dictation
  -> Next.js route handlers -> session, role and project checks -> Supabase/PostgreSQL RLS
                         |-> capture and workflow services -> revision, audit and export tables
                         |-> optional speech or LLM adapters
```

## Trust and calculation boundary

1. The browser submits source text or a consented, bounded WAV recording and project context. It never supplies a trusted role, quantity, or approval.
2. The deterministic parser extracts candidates. An optional, explicitly enabled LLM may propose unresolved values only with transcript evidence. Provider failure leaves the source and deterministic results available.
3. The server validates numeric values, explicit units, context, and corrections. Decimal arithmetic normalizes dimensions and calculates the RCC slab volume. A correction invalidates earlier confirmation.
4. The engineer confirms and submits a versioned snapshot. A different eligible reviewer decides; only approved snapshots are selected for export. Database transactions, RLS, and server authorization enforce these boundaries for the authenticated path.

Provider calls occur outside database transactions, and keys remain server-side. The isolated demo reuses deterministic parsing and CSV formatting with browser-memory synthetic state; its role switch is illustrative rather than an authentication boundary. The workflow migration must still be applied and tested in the target development database before authenticated Phase 3/4 release acceptance.
