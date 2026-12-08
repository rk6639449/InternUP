# Kasauti 2.0

A Next.js App Router application backed by the existing hosted Supabase project and deployed through Vercel. Phase 2 adds authentication and role-based onboarding. Docker and local database infrastructure are not required.

## Run the application

1. Install packages with `npm install`.
2. Preserve an existing `.env.local`; otherwise copy `.env.example` and configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL`.
3. Run `npm run dev` and open <http://localhost:3000>. The application connects to hosted Supabase.

## Supabase and migrations

Migrations in `supabase/migrations` are version-controlled. Never use database reset, truncate, or drop commands against the hosted project. Review `npx supabase db push --dry-run --remote` and verify the project before requesting approval to apply migrations. The Phase 2 bootstrap migration must be applied before employer onboarding works. Hosted database state and Auth email delivery have not been verified by unit tests.

Generate types from the linked hosted project after migrations are applied:

```powershell
npx supabase gen types typescript --linked | Out-File -Encoding utf8 src/types/database.generated.ts
```

The pgTAP suite is retained at `supabase/tests/security_rls.sql`; it is not required for cloud-first development and must not be run destructively against production.

## Vercel and Supabase Auth

Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the actual production `NEXT_PUBLIC_SITE_URL` in Vercel. Keep any service-role key server-only. In Supabase Auth URL Configuration set Site URL to the real production origin and allow the exact `/auth/callback` redirect. Keep email confirmation enabled. See [authentication setup](docs/authentication.md).

## Checks

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npx next build --webpack`

See [architecture](docs/architecture.md), [database design](docs/database.md), [security](docs/security.md), and the [roadmap](docs/development-roadmap.md).
