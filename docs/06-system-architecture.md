# System architecture

MaapFlow is a Next.js TypeScript modular monolith: React UI and server route handlers in one deployable application.

```text
Browser -> Next.js UI -> route handlers -> domain services -> PostgreSQL
                         |                 |-> audit/export/offline sync
                         |-> Supabase Auth and membership checks
                         |-> speech adapter / extraction adapter
```

The browser is never authoritative for permissions, approval, or quantity. Provider secrets remain server-side. AI/speech calls occur outside database transactions. For authenticated Phase 1 reads and writes, route handlers use request-scoped Supabase SSR/PostgREST clients so the caller JWT reaches PostgreSQL RLS. Drizzle is not used in the MVP data path. Zod validates requests, and deterministic domain services own extraction validation and calculations. Provider calls remain behind server-side adapter interfaces.
