import { getSupabaseConfig } from "@/lib/supabase/config";

export default function Home() {
  const isSupabaseConfigured = Boolean(getSupabaseConfig());

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-20 sm:px-10">
      <div className="mb-8 flex items-center gap-3 text-sm font-medium text-zinc-500">
        <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
        Next.js · Supabase · Vercel
      </div>

      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-zinc-950 sm:text-6xl">
        Your app foundation is ready.
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-zinc-600">
        Build with the Next.js App Router and connect Supabase Auth and data
        through server and browser clients.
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
          <h2 className="font-semibold text-zinc-950">
            {isSupabaseConfigured
              ? "Supabase environment is configured"
              : "Add your Supabase project keys to get started"}
          </h2>
        </div>
        <p className="mt-3 text-sm leading-6 text-zinc-600">
          {isSupabaseConfigured
            ? "Server, browser, and session refresh clients are ready to use."
            : "Copy .env.example to .env.local and fill in your project URL and publishable key."}
        </p>
        <code className="mt-4 block overflow-x-auto rounded-lg bg-zinc-950 px-4 py-3 text-sm text-zinc-100">
          npm run dev
        </code>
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
      <p className="mt-16 text-sm text-zinc-400">
        Start building in <code className="text-zinc-600">src/app/page.tsx</code>.
      </p>
    </main>
  );
}
