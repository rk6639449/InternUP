# Feature module ownership

Create feature modules when a workflow is implemented; do not add empty scaffolds.

- `identity`: onboarding, server-authorized role assignment, session-aware workflows.
- `students`: student profile, private contact, availability, academic constraints, and preferences.
- `employers`: organization membership, verification review, and profile workflows.
- `institutions`: institution catalog, academic calendars, membership-scoped administration.
- `internships`: drafting, verified publication, and versioned Pakka Terms.
- `skill-passport`: declared skills, task submissions, reviewer assessment, and evidence sharing.
- `matching`: deterministic hard constraints, explainable matching, and result invalidation.
- Fixed-term matching must validate student availability against confirmed internship schedules. FlexMatch and schedule negotiation are removed from the MVP.
- `shortlists`: server-sanitized candidate projection and mutual interests.
- `offers`: immutable terms snapshots, offer state, and commitments.
- `trust`: reports, moderation, and append-only audit workflows.

Routes compose these modules; database authorization remains in Postgres RLS and explicit server-side authorization checks.
