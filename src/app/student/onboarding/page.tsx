export const instant = false;

import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import Link from "next/link";
import { studentOnboardingAction } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";
import { InstitutionSelects } from "./institution-selects";
import { MatchingSettingsFields } from "@/components/matching-settings-fields";
import { loadMatchingSettings } from "@/features/matching/settings";
import { StudentTaxonomyFields } from "@/components/student-taxonomy-fields";
import { loadStudentTaxonomy } from "@/lib/skills/server";
import { ActionButton } from "@/components/action-button";
import { SetupFrame } from "@/components/setup-frame";
import { Notice } from "@/components/ui";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; code?: string; window?: string }>;
}) {
  return (
    <SetupFrame title="Student profile" description="Edit your education, availability, and skills. You can save optional details later.">
      <Suspense fallback={<StudentOnboardingFormSkeleton />}>
        <StudentOnboardingForm searchParams={searchParams} />
      </Suspense>
    </SetupFrame>
  );
}

function StudentOnboardingFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading onboarding form" className="mt-8 grid gap-4">
      {Array.from({ length: 4 }).map((_, index) => (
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
  searchParams: Promise<{ error?: string; code?: string; window?: string }>;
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
    .select("role,full_name,account_status,onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();
  if (!p || p.account_status !== "active") redirect("/restricted");
  if (p.role !== "student") redirect("/employer/dashboard");
  const { data: old } = await s
    .from("student_profiles")
    .select("academic_year,semester,home_district,university_id,college_id,academic_program_id,visibility_enabled")
    .eq("profile_id", user.id)
    .maybeSingle();
  const { data: universities } = await s.from("universities").select("id,name").eq("is_active", true).order("name");
  const { data: colleges } = await s.from("colleges").select("id,name,university_id").eq("is_active", true).order("name");
  const { data: programs } = await s.from("academic_programs").select("id,name,college_id").eq("is_active", true).order("name");
  const [taxonomy, settings] = await Promise.all([loadStudentTaxonomy(s, user.id), loadMatchingSettings(s, user.id, q.window)]);

  return (
    <>
      {p.onboarding_completed && <Link href="/student/dashboard" className="text-link mb-4 inline-flex min-h-9 items-center">← Overview</Link>}
      {q.error && (
        <Notice tone="error" className="mb-4">
          {q.error === "invalid"
            ? "Check the number ranges and make sure any end date follows the start date."
            : q.error === "college" || q.error === "program"
              ? "Choose a college under the selected university and a program under that college."
              : q.error === "taxonomy"
                ? "Career interests and skills could not be saved. Reload the catalog and try again."
                : q.error === "matching_settings"
                  ? "Check that the availability window has both dates and maximum weekly hours, the preferred mode is acceptable, and the preferred stipend is at least your minimum."
                  : <>Your profile couldn’t be saved. Try again.{q.code ? <> Reference {q.code}.</> : null}</>}
        </Notice>
      )}
      {(!universities?.length || !colleges?.length || !programs?.length) && (
        <Notice tone="warning" className="mb-4">Institution options aren’t available right now. You can save the rest of your profile and select these later.</Notice>
      )}
      <form action={studentOnboardingAction} className="grid gap-4">
        <section className="panel grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <h2 className="font-semibold sm:col-span-2">Personal and education details</h2>
        <label className="field-label">
          Full name
          <input
            name="fullName"
            defaultValue={p.full_name}
            className="field-control"
          />
        </label>
        <InstitutionSelects universities={universities ?? []} colleges={colleges ?? []} programs={programs ?? []} initial={old} />
        <label className="field-label">
          Academic year
          <input
            name="academicYear"
            type="number"
            min="1"
            max="8"
            defaultValue={old?.academic_year ?? ""}
            className="field-control"
          />
        </label>
        <label className="field-label">
          Semester
          <input
            name="semester"
            type="number"
            min="1"
            max="16"
            defaultValue={old?.semester ?? ""}
            className="field-control"
          />
        </label>
        <label className="field-label">
          Home district
          <input
            name="district"
            defaultValue={old?.home_district ?? ""}
            className="field-control"
          />
        </label>
        </section>
        <MatchingSettingsFields key={settings?.window?.id ?? "new"} settings={settings} visible={old?.visibility_enabled ?? true} />
        <section className="panel p-4 sm:p-5"><h2 className="mb-3 font-semibold">Career interests and skills</h2><StudentTaxonomyFields initial={taxonomy} /></section>
        <ActionButton pendingLabel="Saving profile…" className="sm:justify-self-start">Save profile</ActionButton>
      </form>
    </>
  );
}







