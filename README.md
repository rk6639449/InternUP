# Kasauti 2.0

A Next.js App Router application backed by the existing hosted Supabase project and deployed through Vercel. The MVP includes employer verification, Hindi/English/Hinglish voice and text AI internship drafting, fixed schedule terms, Pakka Terms checks, versioned publishing, admin review, and student opportunity discovery. FlexMatch and schedule negotiation are out of MVP scope; old hosted history is retained. Docker and local database infrastructure are not required.

## Run the application

1. Install packages with `npm install`.
2. Preserve an existing `.env.local`; otherwise copy `.env.example` and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`.
3. Run `npm run dev` and open <http://localhost:3000>. The application connects to hosted Supabase.

## Supabase and migrations

Migrations in `supabase/migrations` are version-controlled. Never use database reset, truncate, or drop commands against the hosted project. Review `npx supabase db push --dry-run --remote` and verify the project before applying additive migrations. Hosted database state and Auth email delivery are separate from local unit-test coverage.

Generate types from the linked hosted project after migrations are applied:

```powershell
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.generated.ts
```

The pgTAP suite is retained at `supabase/tests/security_rls.sql`; it is not required for cloud-first development and must not be run destructively against production.

## Vercel and Supabase Auth

Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the actual production `NEXT_PUBLIC_SITE_URL` in Vercel. Keep any service-role key server-only. In Supabase Auth URL Configuration set Site URL to the real production origin and allow the exact `/auth/callback` redirect. Keep email confirmation enabled. For live AI drafting, set server-only `GEMINI_API_KEY` in local and Vercel environments; `GEMINI_MODEL` is optional. Manual drafting works without an AI key. See [authentication setup](docs/authentication.md).

To provision an existing Supabase Auth user as the platform admin, set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, then run `npm run admin:provision -- --email=admin@example.com --confirm-platform-admin-provision` (or pass `--user-id=<uuid>`). The command updates only the matching profile role and requires its explicit confirmation flag.

## Demo openings

Use Node.js 24 and the server credentials in `.env.local`. Preview the seed with
`npm run seed:internships -- --project-ref=amocaeukstntldqamvrd --dry-run`.
After reviewing the plan, replace `--dry-run` with `--confirm-hosted-demo-seed` to publish the demo openings to InternUP.
Re-running preserves existing published terms and dates.

## Matching demo

Open `/student/matches` as a student or `/employer/shortlists` as an employer with a published opening. The employer view needs the server-only `SUPABASE_SERVICE_ROLE_KEY`. Both views calculate matches on demand.

Preview the synthetic student fixtures with `npm run seed:matching-students -- --project-ref=amocaeukstntldqamvrd --dry-run`. Use `--confirm-hosted-matching-seed` to create them. Completed fixtures are preserved on reruns.

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npx next build --webpack`

See [architecture](docs/architecture.md), [database design](docs/database.md), [security](docs/security.md), and the [roadmap](docs/development-roadmap.md).
