import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { DashboardShell, EmptyState, PageHeading, StatCard } from "@/components/dashboard-shell";
import { InternshipHeader, InternshipMeta } from "@/components/internship-card";
import { Icon } from "@/components/ui";
import { indiaToday } from "@/features/matching/constraints";
import { evaluatePair, rankStudent } from "@/features/matching/matching";
import { loadMatchOpenings, loadMyMatchProfile } from "@/features/matching/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export default function StudentDashboard() {
  return <Suspense fallback={<p role="status" className="p-6">Loading your dashboard…</p>}><StudentDashboardContent /></Suspense>;
}

async function StudentDashboardContent() {
  await io();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "student") redirect(profile.role === "employer" ? "/employer/dashboard" : "/admin/dashboard");
  if (!profile.onboarding_completed) redirect("/student/onboarding");

  const [student, openings, { count: declared }, { data: assessed }, { count: confirmed }, { data: pending }] = await Promise.all([
    loadMyMatchProfile(s).catch(() => null), loadMatchOpenings(s).catch(() => null),
    s.from("student_skills").select("skill_id", { count: "exact", head: true }).eq("student_profile_id", user.id),
    s.from("assessment_submissions").select("skill_id").eq("student_profile_id", user.id).eq("evaluation_status", "complete"),
    s.from("internship_offers").select("id", { count: "exact", head: true }).eq("student_profile_id", user.id).eq("status", "accepted"),
    s.rpc("student_invitation_inbox").select("id").eq("state", "pending"),
  ]);
  const pendingCount = Array.isArray(pending) ? pending.length : 0;
  const assessedCount = new Set((assessed ?? []).flatMap(({ skill_id }) => skill_id ? [skill_id] : [])).size;
  const today = indiaToday();
  const matches = student && openings ? openings.map((opening) => ({ opening, match: evaluatePair(student, opening, today) }))
    .filter(({ match }) => match.eligibility === "eligible")
    .sort((a, b) => Number(b.match.relevant) - Number(a.match.relevant) || rankStudent(a.match, b.match)).slice(0, 3) : [];
  const availability = student?.availability.find(({ end }) => end > today);
  const preferredModes = student?.preferences.preferredModes ?? [];

  return <DashboardShell name={profile.full_name} role="Student">
    <PageHeading title={`Welcome, ${profile.full_name.split(" ")[0]}`} action={<Link href="/student/onboarding" className="button button-secondary">Edit profile</Link>} />
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
      <Link href="/student/applications#invitations" className="rounded-xl hover:outline hover:outline-1 hover:outline-brand-focus"><StatCard label="Pending invitations" value={pendingCount} /></Link>
      <Link href="/student/applications" className="rounded-xl hover:outline hover:outline-1 hover:outline-brand-focus"><StatCard label="Confirmed internships" value={confirmed ?? "—"} /></Link>
      <Link href="/student/skills" className="col-span-2 rounded-xl hover:outline hover:outline-1 hover:outline-brand-focus sm:col-span-1"><StatCard label="Assessed skills" value={assessedCount} detail={`${declared ?? 0} declared`} /></Link>
    </div>
    {pendingCount > 0 && <Link href="/student/applications#invitations" className="notice notice-info mt-4 flex items-center justify-between gap-3 font-semibold text-brand">
      Review {pendingCount} pending {pendingCount === 1 ? "invitation" : "invitations"}<Icon name="arrow" size={18} className="shrink-0" />
    </Link>}
    <div className="mt-7 grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold tracking-tight">Internships for you</h2><Link href="/student/matches" className="text-link">View matches →</Link></div>
        {matches.length ? <div className="panel divide-y divide-line">{matches.map(({ opening, match }) => <article className="p-4" key={opening.id}>
          <InternshipHeader title={opening.title} employer={opening.employer} demo={opening.demo} score={match.reciprocalScore} />
          <InternshipMeta stipend={opening.paid ? `${money.format(opening.pay / 100)} / ${opening.basis}` : "Unpaid"}
            duration={`${opening.weeks} weeks`} mode={opening.mode === "onsite" ? "On-site" : opening.mode} location={opening.city ?? opening.district ?? undefined} />
          <Link href={`/student/matches?opening=${opening.id}#opening-${opening.id}`} className="text-link mt-2 inline-flex min-h-8 items-center gap-1">View match <Icon name="arrow" size={15} /></Link>
        </article>)}</div> : <EmptyState title={openings && student ? "No matches yet" : "Matches couldn’t load"} detail="Browse current roles or update your availability and preferences."
          href="/student/opportunities" action="Discover internships" />}
      </section>
      <aside className="space-y-4">
        <section className="panel p-4 sm:p-5">
          <h2 className="font-semibold">Availability and preferences</h2>
          <dl className="mt-3 space-y-2.5 text-sm">
            <div><dt className="text-muted">Upcoming availability</dt><dd>{availability ? `${availability.start} to ${availability.end}` : "No upcoming window"}</dd></div>
            {availability && <div><dt className="text-muted">Weekly hours</dt><dd>Up to {availability.maxHours} hours</dd></div>}
            {preferredModes.length > 0 && <div><dt className="text-muted">Preferred work mode</dt><dd>{preferredModes.map((mode) => mode === "onsite" ? "On-site" : mode).join(", ")}</dd></div>}
          </dl>
          <Link href="/student/onboarding" className="text-link mt-3 inline-flex min-h-9 items-center">Edit availability →</Link>
        </section>
        <section className="panel p-4 sm:p-5"><h2 className="font-semibold">Skill Passport</h2>
          <p className="mt-1 text-sm text-muted">Take a practical assessment for a skill you want to show employers.</p>
          <Link href="/student/skills" className="button button-secondary mt-3">Assess a skill</Link>
        </section>
      </aside>
    </div>
  </DashboardShell>;
}
