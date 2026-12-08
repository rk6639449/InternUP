export const instant = false;

import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { employerOnboardingAction } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

const messages: Record<string, string> = {
  invalid: "Check the required fields and choose a valid organization type.",
  migration: "The app could not resolve the employer onboarding RPC. The function exists in the linked production database, so verify the app is using that same Supabase project and that its API schema cache is current.",
  save: "The organization could not be saved. The server recorded the database error code for troubleshooting.",
};
const codeHelp: Record<string, string> = {
  "42501": "Database permission or policy denied the write.",
  P0001: "The RPC rejected this account’s role, owner membership, or onboarding state.",
  "23505": "A verification submission already exists for this organization.",
  PGRST202: "Supabase’s API could not find the onboarding RPC in its schema cache.",
};

export default function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Employer onboarding</h1>
      <p className="mt-2 text-zinc-600">Organization verification remains pending until reviewed.</p>
      <Suspense fallback={<EmployerOnboardingFormSkeleton />}>
        <EmployerOnboardingForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function EmployerOnboardingFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading employer onboarding form" className="mt-8 grid gap-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-36 animate-pulse rounded bg-zinc-200" />
          <div className="h-12 w-full animate-pulse rounded border bg-zinc-100" />
        </div>
      ))}
      <div className="h-12 w-full animate-pulse rounded bg-emerald-800/30" />
    </div>
  );
}

async function EmployerOnboardingForm({ searchParams }: { searchParams: Promise<{ error?: string; code?: string }> }) {
  await io();
  const { error, code } = await searchParams;
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "employer") redirect(profile.role === "student" ? "/student/dashboard" : "/admin/dashboard");

  return (
    <>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-4 leading-6 text-red-800">{messages[error] ?? messages.save}{code && <span className="mt-1 block text-sm">Database code {code}: {codeHelp[code] ?? "Check the corresponding Supabase or Vercel server log."}</span>}</p>}
      <form action={employerOnboardingAction} className="mt-8 grid gap-4">
        <label>Organization name<input name="organizationName" minLength={2} maxLength={200} required className="mt-1 block w-full rounded border p-3" /></label>
        <label>Organization type<select name="organizationType" required className="mt-1 block w-full rounded border p-3">{["company", "startup", "msme", "nonprofit", "public_sector"].map((value) => <option key={value} value={value}>{value.replace("_", " ")}</option>)}</select></label>
        <label>Industry<input name="industry" minLength={2} maxLength={100} required className="mt-1 block w-full rounded border p-3" /></label>
        <label>District<input name="district" minLength={2} maxLength={100} required className="mt-1 block w-full rounded border p-3" /></label>
        <button className="rounded bg-emerald-800 p-3 text-white">Submit for verification</button>
      </form>
    </>
  );
}
