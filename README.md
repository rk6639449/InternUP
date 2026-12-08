# Kasauti 2.0

Kasauti is a proof-powered internship exchange for Year-2+ students and employers in Uttar Pradesh. This repository is a Next.js App Router modular monolith backed by Supabase and deployable on Vercel. Phase 1 establishes the database, access policies, validation, and project conventions; product screens and matching workflows are later phases.

## Local development

Requirements: Node.js 20+, npm, Docker Desktop (for the local Supabase stack), and the Supabase CLI (`npx supabase`).

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env.local` only if you do not already have a local environment file. Add the Supabase project URL and publishable key. Keep the service role key server-only.
3. Start local Supabase: `npx supabase start`.
4. Apply local migrations and synthetic reference data: `npx supabase db reset`.
5. Start Next.js: `npm run dev` and open <http://localhost:3000>.

The local reset command targets the Supabase stack on the local machine and recreates that local database. Do not use it against a hosted project. Synthetic authenticated accounts can be added to the local stack with `npm run seed:local`; the script requires `--allow-local-seed` and rejects non-local Supabase URLs.

## Supabase database

Migrations in `supabase/migrations` are ordered by timestamp. `supabase/seed.sql` contains synthetic institutions, employers, openings, and skills only. It creates no published openings and uses no production credentials. The pgTAP security suite is `supabase/tests/security_rls.sql`.

Run the local database security checks with `npx supabase test db`. Generate database types after starting the local stack and applying migrations:

```powershell
npx supabase gen types typescript --local | Out-File -Encoding utf8 src/types/database.generated.ts
```

For a hosted project, link the CLI to the intended Supabase project, review `npx supabase db push --dry-run --remote`, and only then apply with `npx supabase db push --remote`. The project reference is available in Supabase Project Settings. Review the target and migration plan before applying any hosted change.

## Vercel deployment

Import the repository into Vercel; it detects Next.js automatically. Configure these environment variables in Vercel for each deployment environment:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` only for server-side code paths that need privileged operations; never prefix it with `NEXT_PUBLIC_` or import it into client code.

Set the production site URL in Supabase Auth URL Configuration when Auth flows are introduced. Vercel deployment and hosted database migrations are separate steps; this Phase 1 change does not deploy either one.

## Commands

- `npm run dev` — run Next.js locally
- `npm run lint` — run ESLint
- `npm run typecheck` — check TypeScript
- `npm test` — run Zod validation unit tests
- `npm run build` — create a production build
- `npx supabase test db` — run local pgTAP database tests

See [architecture](docs/architecture.md), [database design](docs/database.md), [security decisions](docs/security.md), and the [development roadmap](docs/development-roadmap.md).
