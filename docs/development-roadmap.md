# Development roadmap

Phases 1–3 provide the database foundation, authentication/onboarding, public landing page, and role-based dashboard shells. Phase 4 completes the internship supply pipeline. Keep future work incremental and server-authorized.

1. **Database and architecture** — schema, RLS, roles, domain types, validation, seed, test scaffolding, docs. Complete.
2. **Authentication and onboarding** — student sign-up, profile setup, employer registration, and institution access. Complete; employer verification review is in Phase 4.
3. **Landing page and dashboards** — public landing page and role-based workspaces. Foundation complete.
4. **Internship and Pakka Terms** — employer drafting, AI/voice assistance, verification review, immutable terms versions, publishing, and student opportunity visibility. Current phase.
5. **Skill Passport and matching** — task-based evidence, deterministic eligibility gates, explainable scores, and academic-calendar fit.
6. **Fixed-term matching** — check student availability against the confirmed joining date, duration, weekly hours, stipend, location, and academic eligibility. Do not propose alternative schedules. FlexMatch was removed from the MVP.
7. **FairSpread** — transparent allocation, caps, tie-breaking, appeals, and audit.
8. **Mutual-interest handshake** — student/employer interest, contact consent, scoped evidence sharing.
9. **Offers and commitments** — versioned offers, acceptance, expiry, withdrawal, and conflict handling.
10. **Trust and moderation** — reports, dispute workflows, employer enforcement, privacy-preserving audit.
11. **Notifications and analytics** — consent-aware notifications, aggregate metrics, operational monitoring.
12. **Production hardening and expansion** — accessibility, load/security review, governance, and broader geography/institution integrations.

AI drafts and safety warnings are informational inputs for employer review. It must not set eligibility, assignments, verification, consent, or offer state.

The MVP uses fixed internship schedules: one joining date, duration in weeks, and weekly hours. FlexMatch and schedule negotiation were removed; legacy database history is retained. The revised MVP scope supersedes older product references. Hosted Supabase and Vercel remain the database and deployment infrastructure.
