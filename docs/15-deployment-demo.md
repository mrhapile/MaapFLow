# Deployment and demo guide

Deploy a Docker-compatible Next.js application with environment configuration for Supabase, database, speech provider, LLM provider, and object storage only where approved. Use a non-production Supabase project and seeded demo users. Never embed secrets in the client or repository.

Demo script: engineer signs in -> selects Orchid Tower / location / RCC slab -> dictates or types an ambiguous thickness -> resolves unit -> sees 6.525 m³ -> confirms/submits -> reviewer signs in separately -> verifies evidence and approves -> exports approved CSV.

Do not claim direct Wispr API integration, production speech accuracy, statutory approval, or physical-work verification unless independently demonstrated.

## Hackathon container check

From a clean checkout with no `.env` file, run `docker compose up --build` and open [localhost:3000](http://localhost:3000). Choose **Try demo mode** and verify Riverside Tower, Level 2, and RCC Slab S-101 appear. The sample history includes pending, returned, and approved revisions. Use the typed example, clarify `cm`, verify **3.000 m³**, and submit. Switch roles to return it with a reason, correct it as Engineer, and approve the new revision as Reviewer. The approved CSV includes the new approved revision and excludes the older returned one.

Keep `MAAPFLOW_DEMO` unset in production. The hackathon Compose file sets it explicitly and disables demo access whenever Supabase is configured. The demo loads synthetic state into browser memory. Real sign-in, storage, and review continue to use Supabase. Microphone transcription and AI extraction display **Key not set** in the demo.

## Phase 3 and 4 release run

1. Apply all migrations in order to an isolated development Supabase project and provision the development fixtures. Run both SQL permission suites, then run the Playwright suite.
2. Build the container with `docker build -t maapflow .` and start it with `docker run --rm --env-file .env.local -p 3000:3000 maapflow`. Use environment values for the intended project. The runtime image copies the compiled application and production dependencies.
3. Demonstrate a return with a reason, an engineer correction and resubmission, then an independent approval. Preview and download the CSV. Verify the returned revision does not appear in the export.
4. Interrupt connectivity during a second typed or Wispr capture. Reconnect, reload, recover the local draft, and sync. Demonstrate the stale-version prompt with an edit made in another tab.
