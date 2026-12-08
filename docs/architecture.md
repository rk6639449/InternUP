# Architecture

Kasauti uses a modular monolith: one Next.js App Router application, Supabase Auth/Postgres/Storage, and server-side domain modules. Vercel hosts the Next.js application; Supabase remains the data and identity provider.

## Boundaries

- `src/app` composes routes and layouts.
- `src/features/<domain>` is the planned home for domain workflows as they are implemented. See `src/features/README.md` for module ownership.
- `src/lib/supabase` contains request-scoped browser, server, and proxy clients. Privileged service-role access belongs only in server-only modules.
- `src/lib/validations` parses untrusted form/API input with strict Zod schemas.
- `src/types/domain.ts` contains hand-written public/domain DTOs. Supabase-generated database types are kept separately in `src/types/database.generated.ts`.
- `supabase/migrations` is the source of truth for schema, constraints, grants, triggers, and RLS. Seed data is synthetic reference data; hosted Supabase is the database environment.

## Request and authorization flow

The browser uses the publishable key and a user session. Postgres RLS is the final row-level boundary for exposed tables; column grants and database constraints add separate protections. Any privileged workflow must authorize the signed-in user in a server-side module before using the server-only service-role key. Never accept a role, employer verification, publication state, match score, or assessment score from client input.

The identity trigger creates student accounts regardless of user-supplied role metadata. Employer and institution memberships are granted by privileged processes. Candidate identity and contact details are separate: employers do not receive contact details until mutual interest and active explicit student consent exist.

## Authentication and onboarding\n\nPhase 2 uses cookie-backed Supabase SSR sessions, server actions, and trusted `profiles` role resolution. Students save academic basics, availability, preferences, and interests under RLS. Employer onboarding uses narrowly scoped definer RPCs added in the Phase 2 migration; it is not available until that migration is reviewed and applied to the hosted project.\n\n## Product workflow shape

1. Student builds a private profile, academic schedule, availability, interests, and declared skill passport.
2. Employers complete verification and create draft internships with immutable, versioned terms.
3. Deterministic hard constraints and matching are computed server-side; future AI may rank only feasible opportunities.
4. Students express interest. Employers see only a sanitized candidate projection in a future server workflow.
5. Contact details and evidence are revealed only after both parties express interest and the student consents.
6. An accepted offer references a specific immutable terms version.

## Runtime configuration

`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are safe for browser initialization. `SUPABASE_SERVICE_ROLE_KEY` is server-only. Development values belong in ignored `.env.local`; deployment values are configured in Vercel. The application connects to the existing hosted Supabase project. Do not store credentials in migrations, seed data, logs, or source control.
