# Authentication and onboarding

## Status

Phase 2 routes use the existing `@supabase/ssr` clients and hosted Supabase Auth. App actions validate input, authenticate through the cookie-backed server client, and resolve role from `public.profiles`; browser metadata is never an authorization source. The profile insert trigger assigns student by default. Employer signup calls a narrowly scoped RPC after verified sign-in; it cannot create administrator roles.

## Flow

```mermaid
sequenceDiagram
  participant U as User
  participant N as Next.js server action
  participant A as Supabase Auth
  participant P as Profiles/RLS
  U->>N: Register email/password and role choice
  N->>A: signUp with callback URL
  A->>P: Auth trigger creates student profile
  A-->>U: Confirmation email or session
  U->>N: Callback code
  N->>A: Exchange code for cookie session
  N->>P: Employer bootstrap RPC when chosen
  N-->>U: Role-appropriate onboarding
```

```mermaid
flowchart TD
  A[Authenticated request] --> B{Trusted profile active?}
  B -- no --> X[Restricted/login]
  B -- yes --> C{Role}
  C -- student --> D{Onboarding complete?}
  D -- no --> E[Student onboarding]
  D -- yes --> F[Student dashboard]
  C -- employer --> G{Onboarding complete?}
  G -- no --> H[Employer onboarding]
  G -- yes --> I[Employer dashboard]
  C -- institution admin --> J[Institution dashboard shell]
  C -- platform admin --> K[Admin dashboard shell]
```

## Configuration

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_SITE_URL` in Vercel and local environment. The app uses `NEXT_PUBLIC_SITE_URL` in every environment; `NODE_ENV` does not select or construct auth redirect URLs. Set it to `http://localhost:3000` locally and the production origin in Vercel Production. If Vercel Preview deployments need email callbacks, give Preview its own reachable preview origin and allowlist it in Supabase. Use the real Vercel production origin for `NEXT_PUBLIC_SITE_URL`; do not substitute a preview URL for production. In Supabase Auth URL Configuration set Site URL to that origin and add exact callback redirects for production plus the development origin you use. Keep email confirmation enabled unless an authorized project owner intentionally changes it. Configure confirmation and recovery email templates to link to the callback path. Recovery returns to `/reset-password` only through a verified recovery session.

## Security and limits

- Role redirects use `profiles.role`; admin roles are not public registration choices.
- Callback `next` is restricted to safe same-origin paths.
- Recovery responses do not reveal whether the email exists.
- Server actions use the ordinary authenticated client. No service-role key is used.
- Student onboarding writes only own profile rows under RLS. Employer onboarding requires the new migration RPC and remains unavailable until that additive migration is reviewed and deployed.
- Dashboard shells are not complete admin tools. Institution membership scoped dashboards and institution onboarding are deferred.
- No hosted authentication, email delivery, RLS, or database integration checks have been run in this change.

## Development and testing

Run `npm run dev` against hosted Supabase credentials. Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build -- --webpack`. Browser checks require a configured Supabase Auth redirect allowlist and a test inbox. Do not use the local seed script against hosted projects.
