# MVP scope and boundaries

## Included

One seeded project, locations and a rectangular RCC slab BOQ item; two roles; Supabase sign-in; typed/Wispr/direct-audio capture; English and Hinglish parsing; clarification; deterministic volume calculation; revisions; approval/return; CSV export; offline draft recovery.

## Excluded

ERP, payments, GST, inventory, labour, government integrations, multi-discipline calculation libraries, automatic certification, and claims of verified physical construction.

## Scope guard

New work must map to one of the four approved phases in `14-implementation-plan.md`. Otherwise it needs a decision-log entry.

## Demonstration boundary

The credential-free Riverside Tower demo uses synthetic data and in-memory role switching. It demonstrates the product journey and deterministic rules; it does not establish real authentication or persistent review. The authenticated Orchid Tower path uses Supabase Auth, project membership, RLS, and server checks. Provider-dependent audio and AI are disabled by default and are unavailable in the credential-free demo. Keep these paths distinct in every evaluation claim.
