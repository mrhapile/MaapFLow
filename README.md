# MaapFlow

MaapFlow turns a site engineer's spoken or typed rectangular RCC slab measurement into a traceable, human-reviewed billing-support record. The engineer selects a project, location, and BOQ item, reviews extracted dimensions, supplies any missing units, checks the exact volume, and submits a revision. A separate reviewer can return or approve it. Only approved revisions enter a CSV export. This is a focused MVP for one measurement type, not a certified bill or a verification of physical construction.

## What to evaluate

| Question | Evidence |
|---|---|
| Does missing information block a wrong quantity? | Enter `Length 4 m, width 5 m, thickness 15`; MaapFlow asks for the thickness unit before calculating or confirming. See [measurement rules](docs/10-measurement-engine.md). |
| Is AI allowed to decide quantities or approvals? | The parser and optional model propose evidence-backed fields; server validation and Decimal arithmetic calculate the quantity, and an independent reviewer decides. See [voice pipeline](docs/09-voice-ai-pipeline.md) and [security](docs/11-security.md). |
| Are edits and decisions traceable? | The original transcript and correction evidence remain available. Submitted revisions and review/audit events are immutable in the workflow schema. See [database schema](docs/07-database-schema.md). |
| Can an unapproved result reach CSV? | The demo and workflow code filter export snapshots to approved revisions; [CSV tests](tests/csv.test.ts) cover exact values and spreadsheet-safe escaping. |
| What has actually been verified? | See the [requirement-to-evidence matrix](docs/04-functional-requirements.md) and [test status](docs/13-testing.md), including outstanding hosted release checks. |

**Current status:** The credential-free synthetic demo runs the capture-to-approved-CSV story. Authenticated capture and Phase 2 correction/confirmation were checked with development users. Review/export code, migrations, and automated tests exist, but the Phase 3/4 migration, full signed-in browser flow, and deployment acceptance remain open. Paid speech and LLM adapters have mocked test coverage; live provider smoke tests remain open. The demo's role selector simulates two actors and is not a substitute for authenticated permissions.

## Hackathon quick start

1. Run `docker compose up --build` from the repository root. Subsequent starts can use `docker compose up`.
2. Open [http://localhost:3000](http://localhost:3000) and click **Try demo mode**. The demo starts with no `.env` file or credentials.
3. As **Engineer**, choose **Use example**, save the draft, and supply `cm` for thickness. Confirm **3.000 m³** and submit. Switch to **Reviewer** to return it with a reason, then switch back to correct and submit a new revision. The reviewer can approve it and download the approved CSV.

Optional settings from [.env.example](.env.example) are `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for real sign-in, `SPEECH_PROVIDER` and `SPEECH_API_KEY` for direct transcription, and `LLM_PROVIDER` and `LLM_API_KEY` for AI extraction. Set the corresponding provider to `openai` when supplying a provider key.

With `npm run dev`, open [http://localhost:3000/login](http://localhost:3000/login) and select **Try demo mode** below **Sign in**. The demo works alongside Supabase sign-in and keeps its sample data in the browser. To run a separate development instance without Supabase configuration, use `npm run dev:demo` on [port 3001](http://localhost:3001).

Compose enables the isolated demo when Supabase is absent. The demo keeps synthetic measurements and edits in memory until the page is reloaded or closed. For an authenticated deployment, configure Supabase. For the browser demo test, install Chromium and build without Supabase public configuration. This command overrides the checkout’s development values:

```sh
NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='' NEXT_PUBLIC_SUPABASE_ANON_KEY='' npm run build
MAAPFLOW_DEMO=1 npm run test:e2e
```

## Development sign-in

The connected **development** Supabase project contains Orchid Tower fixtures and separate engineer and reviewer test accounts. Each account has a single role on that project. The fixture emails are `engineer@maapflow.local` and `reviewer@maapflow.local`; obtain credentials from the development environment owner. Do not reuse test credentials or fixtures with real project data. The current browser tests contain fixture credentials, so rotate them before sharing the repository beyond the intended development team.

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. The existing checkout already points to its development project. Use the values from your own project when setting up another checkout.
2. For a separate development database, apply the migrations in filename order, create the two test users with confirmed emails through Supabase Auth, then manually apply [the local fixture](supabase/seed.local.sql).
3. Run `npm ci` and `npm run dev`, then open [MaapFlow sign-in](http://localhost:3000/login).
4. Sign in as the engineer and select **Orchid Tower → Level 1 → RCC rectangular slab**. Save `Length 14.5 m, width 3 m, thickness 150`. Supply `mm` when prompted, check the **6.525 m³** result, then confirm. Reopen the draft from **Open a saved draft**. Sign in separately as the reviewer to verify capture is restricted to the engineer.

Apply demo fixtures only to isolated development databases. Keep real employee, project, and credential data out of development fixtures.

## Voice and extraction

Type or use Wispr Flow in the editable transcript field. Direct microphone transcription and opt-in AI extraction are implemented and default to off. To activate either integration in development, use a budgeted OpenAI API project, enter the associated server-only variables from [.env.example](.env.example), and restart the app. The speech adapter uses `gpt-transcribe`, and the LLM fallback uses `gpt-4o-mini`. See the [voice pipeline](docs/09-voice-ai-pipeline.md) for consent, audio limits, and provider data handling.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Development writes to `.next-dev`, while the production build and server use `.next`. This prevents a build from overwriting chunks while the dev server is running.

For the signed-in browser suite, build first, install Chromium with `npx playwright install chromium`, and run `npm run test:e2e` against the development fixtures. Playwright starts the production build on port 3100, so the dev server can stay on port 3000. The suite covers account separation, clarification, correction, confirmation, and draft reload. Use [the SQL permission suite](supabase/tests/phase1_phase2_permissions.sql) to verify RLS, capture history protections, stale writes, and rate limits on a development database.

See the [implementation checklist](docs/14-implementation-plan.md) for the remaining acceptance checks and the [decision log](docs/16-decision-log.md) for authoritative decisions and open blockers.

## Review, export, and draft recovery

Phase 3 and 4 require the workflow migration. After confirming an engineer's draft, select **Submit for review**. Select the same project as the reviewer to open the queue and inspect evidence. Approve the revision or return it with a reason. The engineer can reopen a returned draft, correct it, confirm again, and submit a new revision. The reviewer can preview approved measurements and create and download an immutable CSV snapshot.

Typed and Wispr draft input is saved in the current browser profile. Reopen the workspace after reconnecting to recover it. A pending correction can be synced or compared with the current server draft if the versions conflict. See the [deployment and demo guide](docs/15-deployment-demo.md) for the release checks.
