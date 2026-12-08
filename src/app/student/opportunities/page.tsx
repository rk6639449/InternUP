import Link from "next/link";
import { loadMatchOpenings } from "@/features/matching/server";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell, EmptyState, PageHeading } from "@/components/dashboard-shell";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const nav = [
  { label: "Overview", href: "/student/dashboard", icon: "⌂" },
  { label: "Opportunities", href: "/student/opportunities", icon: "✦" },
  { label: "My Matches", href: "/student/matches", icon: "⇄" },
  { label: "Skill Passport", href: "/student/skills", icon: "✳" },
  { label: "Applications / Offers", href: "/student/applications", icon: "▤" },
  { label: "My Profile", href: "/student/onboarding", icon: "◉" },
  { label: "Settings", href: "/student/settings", icon: "⚙" },
];

function stipend(amount: number | string, basis: string | null) {
  const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(amount) / 100);
  return `${money}${basis ? ` / ${basis}` : ""}`;
}

type OpportunityQuery = Promise<{ q?: string; mode?: string }>;

export default function StudentOpportunitiesPage({ searchParams }: { searchParams: OpportunityQuery }) {
  return <Suspense fallback={<p role="status" className="p-6 text-sm text-slate-600">Loading opportunities…</p>}>
    <StudentOpportunities searchParams={searchParams} />
  </Suspense>;
}

async function StudentOpportunities({ searchParams }: { searchParams: OpportunityQuery }) {
  await io();
  const query = await searchParams;
  const search = (query.q ?? "").trim().slice(0, 100).toLocaleLowerCase("en-IN");
  const mode = ["remote", "hybrid", "onsite"].includes(query.mode ?? "") ? query.mode : "";
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "student") redirect(profile.role === "employer" ? "/employer/dashboard" : "/admin/dashboard");
  if (!profile.onboarding_completed) redirect("/student/onboarding");

  const [published, openings] = await Promise.all([
    s.from("internships").select("id,employer_profile_id,current_terms_version_id,created_at").eq("status", "published").order("created_at", { ascending: false }).limit(100),
    loadMatchOpenings(s).catch(() => null),
  ]);
  const seats = new Map(openings?.map((opening) => [opening.versionId, opening.positions]));
  const internships = published.data?.flatMap((row) => {
    const remaining = row.current_terms_version_id && seats.get(row.current_terms_version_id);
    return remaining ? [{ ...row, available_positions: remaining }] : [];
  });
  const termIds = [...new Set((internships ?? []).map((row) => row.current_terms_version_id).filter((id): id is string => Boolean(id)))];
  const employerIds = [...new Set((internships ?? []).map((row) => row.employer_profile_id))];
  const [{ data: terms }, { data: organizations }] = await Promise.all([
    termIds.length ? s.from("internship_terms_versions").select("id,title,description,learning_objectives,responsibilities,work_mode,district,city,joining_date,duration_weeks,hours_per_week,end_date_exclusive,total_internship_hours,paid_status,guaranteed_stipend_paise,stipend_basis,stipend_frequency,ppo,ppo_conditions,additional_terms").in("id", termIds) : Promise.resolve({ data: [] }),
    employerIds.length ? s.from("employer_profiles").select("id,organization_name,industry,city,district").in("id", employerIds) : Promise.resolve({ data: [] }),
  ]);
  const allTerms = terms ?? [];
  const visibleInternships = (internships ?? []).filter((row) => {
    const term = allTerms.find((item) => item.id === row.current_terms_version_id);
    if (!term || (mode && term.work_mode !== mode)) return false;
    const employer = organizations?.find((item) => item.id === row.employer_profile_id);
    const text = `${term.title} ${term.description} ${term.district ?? ""} ${term.city ?? ""} ${employer?.organization_name ?? ""} ${employer?.industry ?? ""}`.toLocaleLowerCase("en-IN");
    return !search || text.includes(search);
  });
  const visibleTermIds = visibleInternships.map((row) => row.current_terms_version_id).filter((id): id is string => Boolean(id));
  const [{ data: requirements }, { data: termCategories }, { data: categories }] = visibleTermIds.length
    ? await Promise.all([
      s.from("internship_skill_requirements").select("internship_terms_version_id,skill_id,is_required,is_trainable").in("internship_terms_version_id", visibleTermIds),
      s.from("internship_term_categories").select("internship_terms_version_id,skill_category_id").in("internship_terms_version_id", visibleTermIds),
      s.from("skill_categories").select("id,name").eq("is_active", true),
    ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const skillIds = [...new Set((requirements ?? []).map((row) => row.skill_id))];
  const { data: skills } = skillIds.length ? await s.from("skills").select("id,name").in("id", skillIds) : { data: [] };

  return <DashboardShell name={profile.full_name} role="Student" items={nav} activeHref="/student/opportunities">
    <PageHeading eyebrow="Student workspace" title="Internship opportunities" description="Browse current openings with verified employers and clear, versioned terms." action={<Link href="/student/onboarding" className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700">Update my profile</Link>} />
    <p className="-mt-5 mb-5 text-xs text-slate-500">Browse published roles here or see personalized recommendations in <Link href="/student/matches" className="font-semibold text-emerald-900">My Matches</Link>.</p>
    <form method="get" className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_12rem_auto]">
      <label className="sr-only" htmlFor="opportunitySearch">Search opportunities</label><input id="opportunitySearch" name="q" defaultValue={query.q ?? ""} maxLength={100} placeholder="Search role, organization, skill area, or district" className="rounded-xl border border-slate-300 px-4 py-3" />
      <label className="sr-only" htmlFor="workModeFilter">Work mode</label><select id="workModeFilter" name="mode" defaultValue={mode} className="rounded-xl border border-slate-300 bg-white px-4 py-3"><option value="">All work modes</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">Onsite</option></select>
      <button className="rounded-xl bg-emerald-900 px-5 py-3 text-sm font-semibold text-white">Search</button>
    </form>
    {(!openings || published.error) && <p role="alert" className="mb-4 text-sm text-rose-900">Openings couldn’t load. Refresh to try again.</p>}
    <p className="mb-4 text-sm text-slate-500">Showing {visibleInternships.length} available {visibleInternships.length === 1 ? "opportunity" : "opportunities"} from verified employers.</p>
    {visibleInternships.length ? <div className="grid gap-5 lg:grid-cols-2">{visibleInternships.map((row) => {
      const term = allTerms.find((item) => item.id === row.current_terms_version_id);
      if (!term) return null;
      const employer = organizations?.find((item) => item.id === row.employer_profile_id);
      const termSkills = (requirements ?? []).filter((item) => item.internship_terms_version_id === term.id);
      const termCategoryIds = (termCategories ?? []).filter((item) => item.internship_terms_version_id === term.id).map((item) => item.skill_category_id);
      const names = (categories ?? []).filter((item) => termCategoryIds.includes(item.id));
      const isDemo = term.additional_terms?.demoSeed === "kasauti-phase-4-3";
      const ppo = term.ppo === "not_available" ? "No PPO" : term.ppo === "case_by_case" ? "Conditional PPO" : "PPO available";
      return <article key={row.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">{term.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{employer?.organization_name ?? (isDemo ? "Demo employer" : "Verified employer")}{employer?.industry ? ` · ${employer.industry}` : ""}</p>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${isDemo ? "bg-amber-50 text-amber-950" : "bg-emerald-50 text-emerald-900"}`}>
            {isDemo ? "Hackathon demo" : "Verified employer"}
          </span>
        </div>
        {names.length > 0 && <p className="mt-2 text-xs text-slate-600">{names.map(({ name }) => name).join(" · ")}</p>}
        <p className="mt-4 line-clamp-4 text-sm leading-6 text-slate-700">{term.description}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-slate-700"><span className="rounded-full bg-slate-100 px-3 py-1.5 capitalize">{term.work_mode}</span><span className="rounded-full bg-slate-100 px-3 py-1.5">{term.paid_status === "paid" ? `${stipend(term.guaranteed_stipend_paise, term.stipend_basis)} · ${term.stipend_frequency?.replaceAll("_", " ")}` : "Unpaid"}</span><span className="rounded-full bg-slate-100 px-3 py-1.5">{term.duration_weeks ?? "Needs confirmation"} weeks</span><span className="rounded-full bg-slate-100 px-3 py-1.5">{term.hours_per_week ?? "Needs confirmation"} hrs/week</span>{(term.city || term.district) && <span className="rounded-full bg-slate-100 px-3 py-1.5">{[term.city, term.district].filter(Boolean).join(", ")}</span>}</div>
        <p className="mt-4 text-sm"><span className="font-medium">Joining date:</span> {term.joining_date ?? "Needs employer confirmation"} · Ends (exclusive) {term.end_date_exclusive ?? "—"} · {row.available_positions} opening{row.available_positions === 1 ? "" : "s"}</p>
        <p className="mt-2 text-xs font-medium text-slate-700">{ppo}</p>
        <div className="mt-4 flex flex-wrap gap-2">{termSkills.map((item) => <span key={item.skill_id} className={`rounded-full px-3 py-1.5 text-xs ${item.is_required ? "bg-blue-50 text-blue-900" : "bg-violet-50 text-violet-900"}`}>{item.is_required ? "Required" : "Suggested"}{item.is_trainable ? " · trainable" : ""} · {skills?.find((skill) => skill.id === item.skill_id)?.name ?? item.skill_id}</span>)}</div>
        <details className="mt-5 border-t border-slate-100 pt-4"><summary className="cursor-pointer text-sm font-semibold text-emerald-900">Responsibilities and learning goals</summary><div className="mt-4 grid gap-4 sm:grid-cols-2"><div><h3 className="text-sm font-semibold">Responsibilities</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{term.responsibilities.map((value: string, index: number) => <li key={index}>{value}</li>)}</ul></div><div><h3 className="text-sm font-semibold">Learning objectives</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{term.learning_objectives.map((value: string, index: number) => <li key={index}>{value}</li>)}</ul></div></div><div className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-2"><p>Total internship hours: {term.total_internship_hours ?? "Needs confirmation"}</p></div><p className="mt-3 text-xs text-slate-500">PPO: {term.ppo.replaceAll("_", " ")}{term.ppo_conditions ? ` · ${term.ppo_conditions}` : ""}</p></details>
      </article>;
    })}</div> : <EmptyState title="No opportunities match yet" detail="Try a broader search or check back as verified employers publish new roles." href="/student/opportunities" action="Clear search" />}
  </DashboardShell>;
}
