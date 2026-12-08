# InternUP

A Next.js App Router starter configured for Supabase and Vercel.

## Local development

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. In your Supabase project, find the Project URL and publishable key in **Project Settings → API** and add them to `.env.local`.
4. Start the app with `npm run dev` and open <http://localhost:3000>.

The app uses `@supabase/ssr` with separate browser and server clients. `proxy.ts` refreshes Supabase Auth sessions and propagates updated cookies. Supabase environment variables are optional while scaffolding; the home page reports when they have not been added.

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in Vercel. Vercel detects Next.js and configures the build automatically.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` under **Project Settings → Environment Variables** for the environments you plan to deploy.
4. Deploy. For Supabase Auth, add the deployed site URL to the Supabase project's **Authentication → URL Configuration**.

For local preview builds, add the same values to `.env.local`. Never put a Supabase secret or service-role key in a `NEXT_PUBLIC_` variable or browser code.

## Commands

- `npm run dev` — local development
- `npm run build` — production build
- `npm run start` — serve a production build
- `npm run lint` — run ESLint
