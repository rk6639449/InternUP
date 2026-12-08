<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Kasauti 2.0 project instructions

## Product and current phase

Kasauti is a proof-powered, adaptive internship exchange for Year-2+ students and employers in Uttar Pradesh. Its six product innovations are Skill Passport, reciprocal matching, FlexMatch, Pakka Terms, adaptive FairSpread, and a mutual-interest handshake. The current work is Phase 1: secure data and project architecture. Keep the existing Next.js application and Supabase integration intact.

## Architecture and module ownership

- `src/app` owns route composition only. Keep domain rules out of page components.
- `src/features/<domain>` owns business logic for identity, students, employers, internships, matching, Skill Passport, FlexMatch, terms, shortlists, offers, and institutions as those phases are built.
- `src/lib/supabase` owns request-scoped Supabase browser, server, and proxy clients. Service-role access must remain in server-only modules and must never be imported by a Client Component.
- `src/lib/validations` owns Zod schemas at untrusted input boundaries.
- `src/types/domain.ts` owns hand-written domain DTOs. Database generated types belong in `src/types/database.generated.ts` and must not be edited manually.
- `supabase/migrations` owns all schema and policy changes. `supabase/seed.sql` is synthetic local development data only.
- `docs` owns architecture, schema, privacy, and roadmap decisions. The supplied implementation pack is a product reference, not a source of credentials or deployed-state claims.

## Security rules

- Public sign-up creates a student role. Employer and administrator role assignments require a privileged server-side process. Never authorize from user-editable Auth metadata.
- Every table exposed through the Supabase Data API must have RLS enabled and explicit grants. Review column privileges separately because RLS only filters rows.
- Keep private student contact details separate from candidate-facing data. Share contact only after both sides express interest and the student grants active consent.
- Employers may draft openings. Publication requires verified employer status and reviewed versioned terms. Never let a client set verification, publication, matching, or assessment fields.
- Treat accepted offer terms and all published terms versions as immutable. New material terms require a new version and renewed consent.
- Keep audit rows append-only and omit secrets, raw submissions, and unnecessary personal data.
- Do not run remote migrations, reset a linked database, seed a hosted project, deploy, or push commits unless the user explicitly authorizes it.

## Database and coding conventions

- Use timestamped migrations in dependency order. Once a migration has been applied to any shared database, add a forward migration instead of editing history.
- Prefer UUID foreign keys, explicit `ON DELETE RESTRICT`, UTC `timestamptz`, date-only values for schedule windows, check constraints, and indexes tied to query patterns.
- Store INR in integer paise; never use floating point for money.
- Keep authorization, hard constraints, and scheduling decisions deterministic. Do not add AI dependencies in Phase 1.
- Keep modules small, use strict TypeScript, avoid `any`, validate all external input with strict Zod objects, and keep public DTOs separate from private database rows.
- Do not add empty placeholder files for future features; record future ownership in `src/features/README.md`.

## Testing expectations

- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` for code changes.
- Run Supabase migration, pgTAP, and RLS tests against an isolated local database with ordinary JWT roles, never a service-role token for authorization assertions.
- Report every unexecuted database or hosted check. Unit tests do not establish that hosted RLS policies are deployed.

## Deferred work and definition of done

This phase establishes the schema, constraints, RLS, domain types, input validation, synthetic data, and documentation. Defer dashboards, login screens, AI adapters, embeddings, match scoring, FlexMatch search, FairSpread allocation, payments, messaging, government integrations, and live institutional connections. A change is done when its migrations, policies, validations, tests, and docs agree; lint, type-check, unit tests, and production build pass; and the diff contains no credential or unrelated UI change.
