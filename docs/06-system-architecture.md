# System architecture

MaapFlow is a Next.js TypeScript modular monolith: React UI and server route handlers in one deployable application.

```text
Browser -> Next.js UI -> route handlers -> domain services -> PostgreSQL
                         |                 |-> audit/export/offline sync
                         |-> Supabase Auth and membership checks
                         |-> speech adapter / extraction adapter
```

The browser is never authoritative for permissions, approval, or quantity. Provider secrets remain server-side. AI/speech calls occur outside database transactions. Database access uses PostgreSQL with Drizzle ORM, Zod contracts, decimal.js calculations, and Supabase RLS as defence in depth.
