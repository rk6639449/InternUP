# Database design

The migration sequence is dependency-ordered. Apply changes through Supabase migrations; once shared, evolve with forward migrations rather than rewriting applied history.

## Migration sequence

1. `20261208090000_identity_and_access.sql` — profiles, server-assigned roles/status, access helpers.
2. `20261208091000_institutions_and_academics.sql` — universities, colleges, programs, calendars, requirements, memberships.
3. `20261208092000_student_and_employer_profiles.sql` — private student data, employer accounts, and verification records.
4. `20261208093000_internships_and_versioned_terms.sql` — internships and immutable terms versions.
5. `20261208094000_skill_passport.sql` — skills, claims, task versions, submissions, evidence.
6. `20261208095000_matching_and_flexmatch.sql` — historical match results and proposals (legacy proposals are inaccessible to ordinary API roles).
7. `20261208100000_interests_shortlists_and_offers.sql` — mutual interests, shortlists, consent, offers, commitments.
8. `20261208101000_trust_reports_and_audit.sql` — reports, flags, and append-only audit data.
9. `20261208112000_fixed_internship_schedules.sql` — fixed schedule fields; preserves ambiguous legacy terms and proposal history.

## Relationship map

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : identity
  PROFILES ||--o| STUDENT_PROFILES : student
  STUDENT_PROFILES ||--|| STUDENT_PRIVATE_CONTACTS : private_contact
  STUDENT_PROFILES ||--o{ STUDENT_AVAILABILITY : schedules
  STUDENT_PROFILES ||--o{ STUDENT_SKILLS : declares
  COLLEGES ||--o{ ACADEMIC_PROGRAMS : offers
  UNIVERSITIES ||--o{ COLLEGES : includes
  EMPLOYER_PROFILES ||--o{ EMPLOYER_MEMBERSHIPS : has
  EMPLOYER_PROFILES ||--o{ EMPLOYER_VERIFICATIONS : submits
  EMPLOYER_PROFILES ||--o{ INTERNSHIPS : posts
  INTERNSHIPS ||--o{ INTERNSHIP_TERMS_VERSIONS : versions
  INTERNSHIPS ||--o{ MATCH_RESULTS : yields
  STUDENT_PROFILES ||--o{ MATCH_RESULTS : receives
  STUDENT_PROFILES ||--o{ MATCH_INTERESTS : expresses
  INTERNSHIPS ||--o{ MATCH_INTERESTS : receives
  STUDENT_PROFILES ||--o{ STUDENT_EVIDENCE_SHARES : authorizes
  INTERNSHIPS ||--o{ INTERNSHIP_OFFERS : offers
  STUDENT_PROFILES ||--o{ INTERNSHIP_OFFERS : receives
  INTERNSHIP_TERMS_VERSIONS ||--o{ INTERNSHIP_OFFERS : snapshots
```

This map is conceptual; inspect migrations for exact names, keys, and policies. INR amounts use integer paise. Academic and availability periods use date-only, half-open ranges. Timestamps use `timestamptz`.

## Data handling

- Private contact details, verification identifiers, assessment evidence, and reports have narrower policies than public catalog data.
- Employer profiles and internships are visible publicly only once employer verification and publication requirements are satisfied.
- Role, status, verification, assessment, matching, shortlist, and offer writes are server-owned.
- Terms versions and audit events are append-only. Offers retain a foreign key to the accepted terms version.
- Deletions favor `ON DELETE RESTRICT` so decisions and audit trails are not silently erased.

The shared skill taxonomy stores a primary category per skill. Student interests reference categories separately from self-declared skills. Employer categories link to individual terms versions. The catalog was curated for Kasauti with [NSDC Sector Skill Councils](https://nsdcindia.org/sector-skill-councils), [National Occupational Standards](https://nsdcindia.org/nos), and [ESCO Skills & Competences](https://esco.ec.europa.eu/en/classification/skill-main) as references.

## Local seed

`supabase/seed.sql` uses synthetic UP institutions and employers, placeholder program/calendar records, canonical skills and aliases, draft-only openings, and deterministic requirement examples. It intentionally has no real people, production keys, or published listings.
