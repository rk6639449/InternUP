export const instant = false;

import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { studentOnboardingAction } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";
import { InstitutionSelects } from "./institution-selects";
import { StudentTaxonomyFields } from "@/components/student-taxonomy-fields";
import { loadStudentTaxonomy } from "@/lib/skills/server";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; code?: string }>;
}) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Student onboarding</h1>
      <p className="mt-2 text-zinc-600">
        Save your profile and return any time before completing it.
      </p>
      <Suspense fallback={<StudentOnboardingFormSkeleton />}>
        <StudentOnboardingForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function StudentOnboardingFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading onboarding form" className="mt-8 grid gap-4">
      {Array.from({ length: 15 }).map((_, index) => (
        <div key={index} className="space-y-2">
          <div className="h-4 w-32 animate-pulse rounded bg-zinc-200" />
          <div className="h-12 w-full animate-pulse rounded border bg-zinc-100" />
        </div>
      ))}
      <div className="h-12 w-full animate-pulse rounded bg-emerald-800/30" />
    </div>
  );
}

async function StudentOnboardingForm({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; code?: string }>;
}) {
  await io();
  const q = await searchParams;
  const s = await createClient();
  const {
    data: { user },
  } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: p } = await s
    .from("profiles")
    .select("role,full_name,account_status")
    .eq("id", user.id)
    .maybeSingle();
  if (!p || p.account_status !== "active") redirect("/restricted");
  if (p.role !== "student") redirect("/employer/dashboard");
  const { data: old } = await s
    .from("student_profiles")
    .select("academic_year,semester,home_district,university_id,college_id,academic_program_id")
    .eq("profile_id", user.id)
    .maybeSingle();
  const { data: universities } = await s.from("universities").select("id,name").eq("is_active", true).order("name");
  const { data: colleges } = await s.from("colleges").select("id,name,university_id").eq("is_active", true).order("name");
  const { data: programs } = await s.from("academic_programs").select("id,name,college_id").eq("is_active", true).order("name");
  const taxonomy = await loadStudentTaxonomy(s, user.id);

  return (
    <>
      {q.error && (
        <p role="alert" className="mt-4 text-red-700">
          {q.error === "invalid"
            ? "Optional fields are accepted. Any number must be within its range; if both dates are entered, end must follow start."
            : q.error === "college" || q.error === "program"
              ? "Please choose a college under the selected university and a program under that college. The form now fills matching parent IDs automatically; refresh and try again."
              : q.error === "taxonomy"
                ? "Career interests and skills could not be saved. Reload the catalog and try again."
                : <>Your profile could not be saved at step <strong>{q.error}</strong>{q.code ? <> (database code <strong>{q.code}</strong>)</> : null}. This identifies the failed database write.</>}
        </p>
      )}
      {(!universities?.length || !colleges?.length || !programs?.length) && (
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 p-3 text-amber-950">
          Institution options are not configured in this Supabase project yet. You can save the rest of your profile and select these later.
        </p>
      )}
      <form action={studentOnboardingAction} className="mt-8 grid gap-4">
        <label>
          Full name
          <input
            name="fullName"
            defaultValue={p.full_name}
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <InstitutionSelects universities={universities ?? []} colleges={colleges ?? []} programs={programs ?? []} initial={old} />
        <label>
          Academic year
          <input
            name="academicYear"
            type="number"
            min="2"
            max="8"
            defaultValue={old?.academic_year ?? ""}
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Semester
          <input
            name="semester"
            type="number"
            min="1"
            max="16"
            defaultValue={old?.semester ?? ""}
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Home district
          <input
            name="district"
            defaultValue={old?.home_district ?? ""}
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Availability start
          <input
            name="availableFrom"
            type="date"
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Availability end (exclusive)
          <input
            name="availableTo"
            type="date"
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Weekly hours
          <input
            name="weeklyHours"
            type="number"
            min="1"
            max="168"
            
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Preferred duration (weeks)
          <input
            name="durationWeeks"
            type="number"
            min="1"
            max="104"
            
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Minimum stipend (INR/month)
          <input
            name="minimumStipendRupees"
            type="number"
            min="0"
            
            className="mt-1 block w-full rounded border p-3"
          />
        </label>
        <label>
          Work mode
          <select defaultValue="" name="workMode" className="mt-1 block w-full rounded border p-3">
            <option value="">Skip for now</option><option value="remote">Remote</option>
            <option value="hybrid">Hybrid</option>
            <option value="onsite">On-site</option>
          </select>
        </label>
        <label>
          PPO preference
          <select defaultValue="" name="ppoPreference" className="mt-1 block w-full rounded border p-3">
            <option value="">Skip for now</option><option value="indifferent">Indifferent</option>
            <option value="preferred">Preferred</option>
            <option value="required">Required</option>
          </select>
        </label>
        <StudentTaxonomyFields initial={taxonomy} />
        <button className="rounded bg-emerald-800 p-3 text-white">
          Save and continue
        </button>
      </form>
    </>
  );
}







