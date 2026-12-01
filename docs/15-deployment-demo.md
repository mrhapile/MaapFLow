# Deployment and demo guide

Deploy a Docker-compatible Next.js application with environment configuration for Supabase, database, speech provider, LLM provider, and object storage only where approved. Use a non-production Supabase project and seeded demo users. Never embed secrets in the client or repository.

## Five-minute evaluation path

1. From a clean checkout, run `docker compose up --build`, open `http://localhost:3000`, and choose **Try demo mode**. No API key or Supabase account is required.
2. As Engineer, choose **Use example** and extract. The missing thickness unit blocks confirmation. Supply `cm`, inspect the source evidence and `3.000 m³`, then confirm and submit.
3. Switch to Reviewer, return the revision with a reason, then switch back to Engineer, correct and resubmit. Reviewer approval permits an approved CSV download. Check that the returned revision is excluded.
4. For the authenticated release evaluation, apply migrations to an isolated development Supabase project and run the SQL and signed-in browser suites below. This step remains pending; demo role switching cannot stand in for it.

Evidence map: [requirements](04-functional-requirements.md), [architecture boundary](06-system-architecture.md), [test status](13-testing.md), and [open blockers](16-decision-log.md).

Authenticated demo script after release checks: engineer signs in -> selects Orchid Tower / location / RCC slab -> dictates or types an ambiguous thickness -> resolves unit -> sees 6.525 m³ -> confirms/submits -> reviewer signs in separately -> verifies evidence and approves -> exports approved CSV.

Do not claim direct Wispr API integration, production speech accuracy, statutory approval, or physical-work verification unless independently demonstrated.

## Hackathon container check

From a clean checkout with no `.env` file, run `docker compose up --build` and open [localhost:3000](http://localhost:3000). Choose **Try demo mode** and verify Riverside Tower, Level 2, and RCC Slab S-101 appear. The sample history includes pending, returned, and approved revisions. Select **Continue to capture**, choose **Use example**, then **Extract measurement**. Clarify `cm`, verify **3.000 m³**, confirm, and submit. Switch roles to return it with a reason, correct it as Engineer, and approve the new revision as Reviewer. Open **Export** to preview and download the approved CSV. It includes the new approved revision and excludes the older returned one.

On the local development server, open [localhost:3000/login](http://localhost:3000/login) and select **Try demo mode** below **Sign in**. Both options work when the checkout has Supabase configured. To launch a separate development instance without Supabase configuration, run `npm run dev:demo` and open [localhost:3001](http://localhost:3001).

Keep `MAAPFLOW_DEMO` unset in production. The hackathon Compose file sets it explicitly. Production builds only expose the demo when the flag is set and Supabase is absent. The demo loads synthetic state into browser memory. Real sign-in, storage, and review continue to use Supabase. The demo uses typed input and marks microphone transcription and AI extraction as unavailable.

## Phase 3 and 4 release run

1. Apply all migrations in order to an isolated development Supabase project and provision the development fixtures. Run both SQL permission suites, then run the Playwright suite.
2. Build the container with `docker build -t maapflow .` and start it with `docker run --rm --env-file .env.local -p 3000:3000 maapflow`. Use environment values for the intended project. The runtime image copies the compiled application and production dependencies.
3. Demonstrate a return with a reason, an engineer correction and resubmission, then an independent approval. Preview and download the CSV. Verify the returned revision does not appear in the export.
4. Interrupt connectivity during a second typed or Wispr capture. Reconnect, reload, recover the local draft, and sync. Demonstrate the stale-version prompt with an edit made in another tab.
