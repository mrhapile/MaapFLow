# Deployment and demo guide

Deploy a Docker-compatible Next.js application with environment configuration for Supabase, database, speech provider, LLM provider, and object storage only where approved. Use a non-production Supabase project and seeded demo users. Never embed secrets in the client or repository.

Demo script: engineer signs in -> selects Orchid Tower / location / RCC slab -> dictates or types an ambiguous thickness -> resolves unit -> sees 6.525 m³ -> confirms/submits -> reviewer signs in separately -> verifies evidence and approves -> exports approved CSV.

Do not claim direct Wispr API integration, production speech accuracy, statutory approval, or physical-work verification unless independently demonstrated.

## Phase 3 and 4 release run

1. Apply all migrations in order to an isolated development Supabase project and provision the development fixtures. Run both SQL permission suites, then run the Playwright suite.
2. Build the container with `docker build -t maapflow .` and start it with `docker run --rm --env-file .env.local -p 3000:3000 maapflow`. Use environment values for the intended project. The runtime image copies the compiled application and production dependencies.
3. Demonstrate a return with a reason, an engineer correction and resubmission, then an independent approval. Preview and download the CSV. Verify the returned revision does not appear in the export.
4. Interrupt connectivity during a second typed or Wispr capture. Reconnect, reload, recover the local draft, and sync. Demonstrate the stale-version prompt with an edit made in another tab.
