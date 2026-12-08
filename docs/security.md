# Security and privacy decisions

RLS is enabled for all tables created by the Phase 1 migrations. Explicit grants complement row policies; column-specific grants protect server-controlled fields from direct Data API writes. The service role bypasses RLS and must remain server-side.

## Access matrix

| Data | Anonymous | Student | Employer member | Institution admin | Platform admin / service |
| --- | --- | --- | --- | --- | --- |
| Active institutions and academic catalog | Read | Read | Read | Read/manage scoped | Read/manage |
| Own student profile and preferences | None | Read/write own | None | Read scoped | Manage |
| Other student profile rows | None | None | No raw student rows | Read scoped where allowed | Manage |
| Student private contact | None | Own only; mutual interest plus explicit consent for recipient | Only after mutual interest and active student consent | No default access | Manage for authorized workflows |
| Employer profile | Verified public fields | Verified public fields | Read/update own | No default access | Manage |
| Employer verification identifiers | None | None | Own organization | No default access | Review/manage |
| Internship | Published, verified listings | Published, verified listings | Own organization | No default access | Draft/review/publish |
| Match results and raw shortlists | None | Own results | No direct raw shortlist access | None | Compute and produce sanitized projection |
| Terms versions and offers | Published terms only | Own offers | Own offers | None | Create and transition |
| Audit logs | None | None | None | None | Append/read by privileged workflow |

The table is a policy intent summary. Verify exact policies and grants in the migration files and against the target database before enabling future workflows.

## High-risk boundaries

- Auth user metadata cannot assign privileged roles. Public sign-up defaults to student; role changes are restricted to privileged operations.
- Identity, contact, GSTIN/Udyam, reviewer information, assessment evidence, reports, and audit data are kept out of public catalog projections.
- RLS policies are not a substitute for validating input, limiting columns, or reviewing security-definer functions.
- Consent is explicit, scoped, and revocable. Mutual interest alone does not reveal a student's contact details.
- Service-role requests must never be made from a browser or Client Component.
- Candidate and shortlist projections use opening-scoped opaque IDs. A shortlist addition stays private. The invitation inbox shows only sent invitations to their recipients. Responding to an invitation never grants contact consent or reserves a seat.

## Internship generation

The hosted database keeps separate rolling counters for request admission and upstream attempts. Server attempts reserve a slot before Gemini runs. A failure to contact the quota store leaves manual posting available. The application does not send organization documents or private student data to Gemini.

Guardrail decisions use the administrator-only append-only audit log. Events contain actor and organization IDs, reason and decision codes, model, elapsed time, correlation ID and token counts when available. They follow the project's security audit retention policy. The quota table is operational data only. Reservations older than 24 hours are pruned for each active account at its next request. An administrator can periodically remove stale rows for dormant accounts with `delete from private.internship_ai_usage where used_at < now() - interval '2 days';`.

Gemini's output cannot publish internships. Both manual and AI-assisted postings pass the same server-side Pakka Terms validation before the service-only RPC checks authorization and versions the confirmed terms. Deterministic multilingual rules and quoted evidence checks reduce misuse and invented factual commitments. Ambiguous language and novel manipulation attempts still require employer review or moderation.

## Verification limits

The migration and pgTAP test files are local artifacts until applied and run against a disposable local Supabase database. A passing application unit test does not show that RLS behaves correctly. Hosted policy state, backups, Auth settings, Storage policies, Vercel secrets, and live deployment have not been verified by this Phase 1 implementation.
