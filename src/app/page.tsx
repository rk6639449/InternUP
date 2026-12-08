import { getSupabaseConfig } from "@/lib/supabase/config";

export default function Home() {
  const isSupabaseConfigured = Boolean(getSupabaseConfig());

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-20 sm:px-10">
      <div className="mb-8 flex items-center gap-3 text-sm font-medium text-emerald-800">
        <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
        Kasauti 2.0 · Uttar Pradesh
      </div>

      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-zinc-950 sm:text-6xl">
        Find an internship that fits your future.
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-zinc-600">
        A trusted internship exchange connecting students and employers through clear expectations, practical skills, and real opportunities.
      </p>

      <section
        className="mt-10 max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        aria-live="polite"
      >
        <div className="flex items-center gap-3">
          <span
            className={`size-2.5 rounded-full ${isSupabaseConfigured ? "bg-emerald-500" : "bg-amber-500"}`}
            aria-hidden="true"
          />
          <h2 className="font-semibold text-zinc-950">{isSupabaseConfigured ? "Ready to get started?" : "Supabase setup needed"}</h2>
        </div>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          {isSupabaseConfigured
            ? "Create a student or employer account to build your profile."
            : "Configure the existing hosted Supabase project before registering."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href="/register" className="rounded-lg bg-emerald-800 px-5 py-3 font-medium text-white hover:bg-emerald-900">Create an account</a>
          <a href="/login" className="rounded-lg border border-zinc-300 px-5 py-3 font-medium text-zinc-900 hover:bg-zinc-50">Sign in</a>
        </div>
      </section>

      <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium">
        <a
          className="text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950"
          href="https://supabase.com/docs/guides/auth/server-side/nextjs"
          target="_blank"
          rel="noreferrer"
        >
          Supabase setup guide
        </a>
        <a
          className="text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-zinc-950"
          href="https://vercel.com/docs/frameworks/nextjs"
          target="_blank"
          rel="noreferrer"
        >
          Deploy on Vercel
        </a>
      </nav>
    </main>
  );
}
