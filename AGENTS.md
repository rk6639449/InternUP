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

Kasauti is a proof-powered internship exchange for students and employers in Uttar Pradesh. Phase 1 database architecture, Phase 2 authentication/onboarding, and Phase 3 landing/dashboard foundations exist. Phase 4 completes the employer supply pipeline: verification review, voice/text AI drafting, Pakka Terms validation, versioned publishing, and student opportunity visibility. Keep the existing Next.js application and Supabase integration intact. Development is cloud-first: hosted Supabase is the database environment and Vercel is deployment. Docker and local database infrastructure are not required.

## Architecture and module ownership

- `src/app` owns route composition only. Keep domain rules out of page components.
- `src/features/<domain>` owns business logic for identity, students, employers, internships, fixed-term matching, Skill Passport, terms, shortlists, offers, and institutions as those phases are built.
- `src/lib/supabase` owns request-scoped Supabase browser, server, and proxy clients. Service-role access must remain in server-only modules and must never be imported by a Client Component.
- `src/lib/validations` owns Zod schemas at untrusted input boundaries.
- `src/types/domain.ts` owns hand-written domain DTOs. Database generated types belong in `src/types/database.generated.ts` and must not be edited manually.
- `supabase/migrations` owns all schema and policy changes. `supabase/seed.sql` is synthetic reference data only; hosted Supabase is the database environment.
- `docs` owns architecture, schema, privacy, and roadmap decisions. The supplied implementation pack is a product reference, not a source of credentials or deployed-state claims.

## Security rules

- Public sign-up creates a student role. Employer and administrator role assignments require a privileged server-side process. Never authorize from user-editable Auth metadata.
- Every table exposed through the Supabase Data API must have RLS enabled and explicit grants. Review column privileges separately because RLS only filters rows.
- Keep private student contact details separate from candidate-facing data. Share contact only after both sides express interest and the student grants active consent.
- Employers may draft openings. Publication requires verified employer status and reviewed versioned terms. Never let a client set verification, publication, matching, or assessment fields.
- Treat accepted offer terms and all published terms versions as immutable. New material terms require a new version and renewed consent.
- Keep audit rows append-only and omit secrets, raw submissions, and unnecessary personal data.
- Never reset, truncate, drop application schemas, or repair hosted migration history automatically. Review remote dry runs and obtain explicit approval before applying hosted migrations or changing production Auth settings. Deploy through existing Vercel only after approval.

## Database and coding conventions

- Use timestamped, version-controlled migrations in dependency order. Every completed phase should be deployable against real hosted data. Once a migration has been applied to any shared database, add a forward migration instead of editing history.
- Prefer UUID foreign keys, explicit `ON DELETE RESTRICT`, UTC `timestamptz`, date-only values for schedule windows, check constraints, and indexes tied to query patterns.
- Store INR in integer paise; never use floating point for money.
- Keep authorization, hard constraints, and scheduling decisions deterministic. Do not add AI dependencies in Phase 1.
- Keep modules small, use strict TypeScript, avoid `any`, validate all external input with strict Zod objects, and keep public DTOs separate from private database rows.
- Do not add empty placeholder files for future features; record future ownership in `src/features/README.md`.

## Testing expectations

- Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` for code changes.
- Prefer targeted non-destructive hosted checks with isolated synthetic accounts and ordinary user contexts. Preserve pgTAP for future use; Docker and local Supabase are not required.
- Report every unexecuted database or hosted check. Unit tests do not establish that hosted RLS policies are deployed.

## Deferred work and definition of done

Phases 1–4.3 provide the database, role-based workspaces, and internship supply pipeline. Phase 5 adds reciprocal matching and private shortlists. Employers send versioned invitations to a student's in-app inbox. Defer payments, messaging, government integrations, and live institutional connections. Deterministic checks and trusted server actions own verification, publication, eligibility, consent, and offer state.

MVP scope update: FlexMatch and flexible internship requirements are removed. New internship terms use a fixed joining date, duration in weeks, and weekly hours. Do not reintroduce schedule flexibility fields or negotiation workflows. Existing FlexMatch tables and historical schedule columns are deprecated and retained for data/offer history; ordinary API roles cannot access FlexMatch proposals. The revised MVP scope supersedes older product-reference packs.

Phase 4.2 uses the shared Supabase skill taxonomy as the source of truth for matching and Skill Passport. Compare canonical skill IDs and keep student career interests and internship categories separate from skill claims. Student selections are self-declared and never create assessment evidence. Resolve Gemini output against active catalog names and aliases. Seed catalog changes through reviewed forward migrations.

Academic year and program do not restrict opportunities. Availability, weekly hours and schedule conflicts affect the schedule score only. Enforce work mode, required districts, any stated stipend floor, and a required PPO. Skill coverage is the fraction of distinct required skills declared by the student. Skill gaps lower the score without restricting eligibility. Omit this component when the opening lists no required skills. Rank published, verified, open opportunities by the harmonic mean of student and employer scores. Omit unknown components when calculating scores. Preserve historical match and offer rows. Keep raw candidate inputs server-side and return opening-scoped, college-blind results to employers.

Phase 6 adds the optional Skill Passport at `/student/skills`. Reuse immutable assessment versions per canonical skill and language. Students can save and resume drafts. Gemini prepares new assessments and grades the practical answers against stored criteria. The server grades multiple-choice answers and combines both totals. Submitted answers are immutable, and failed evaluation preserves them for a rate-limited retry. Answer keys, reference solutions, raw answers, and quotes stay private. Employer recommendations and shortlists show opening-relevant scores and fixed rubric strengths. Keep skill declarations separate from assessment results.

Matching algorithm `kasauti-fixed-v4` adds `0.25 × V × (1 − E_base)` to employer suitability before calculating the reciprocal score. `V` is the average of the best valid scores across distinct requested skills, counting missing results as zero. Configure the coefficient with `MATCH_EVIDENCE_BOOST` and the 24-hour default retake cooldown with `ASSESSMENT_RETAKE_HOURS`. The usual mandatory constraints still run before scoring. The hosted assessment seed script prepares the 15 configured English assessments and skips skills that already have an approved version.

Phase 7 adds Adaptive FairSpread to employer recommendations. Recalculate it on demand over active openings in stable round-robin passes. Count only the first five positions per opening. Subtract `min(FAIRSPREAD_COEFFICIENT × exposure, 0.06)` from the ranking index, with a default coefficient of `0.015`. Show the original percentages, preserve the underlying scores and student ordering, and offer Highest match as an alternate employer sort.

Students confirm the pinned terms before acceptance. The database serializes acceptance by student and opening, creates an accepted offer and commitment atomically, and rejects overlaps using half-open dates. Accepted offers determine remaining seats. Private shortlists retain withdrawn, expired, declined, and confirmed invitation history. Older accepted invitation responses require confirmation before reserving seats. Students explicitly grant or revoke contact sharing after confirmation. Only active members of the hiring organization can read consented contact details through the opening-scoped server projection.

## Internship AI guardrails

Internship generation accepts one normalized English, Hindi or Hinglish description from an active employer with active organization membership. Apply deterministic intent screening and Pakka Terms to the original input. Keep Gemini system instructions separate from employer text, use one request for classification and extraction, and validate the strict structured result. Verify quoted evidence and units before filling factual fields. Keep unsupported terms unresolved and resolve proposed names against the active skill taxonomy. Suggestions must never become mandatory skills by default. Internship guardrails do not apply to Skill Passport generation or grading.

Use hosted Supabase rolling quotas for both admitted requests and each actual Gemini attempt. Default to five per minute and 50 per 24 hours per account, a 30-second shared deadline, and at most one retry. Fail closed when quotas are unavailable and keep manual posting usable. Record only decision, reason code, actor, organization, model, timing, correlation ID and token counts in the existing administrator-only audit log. Never record transcripts, prompts, credentials, audio or private data.

Run the shared Pakka Terms checks on source text, generated draft text and the final edited posting. Store explicit pay, payout schedule, fixed schedule, and PPO terms when applicable. A verified employer must confirm the final terms. Write immutable versions through the service-only reviewed publication RPC and retain admin review for ambiguous conditions. Ordinary employer sessions must never be able to publish an unreviewed version through Supabase.
