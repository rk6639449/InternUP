import Link from "next/link";
import { loadMatchOpenings } from "@/features/matching/server";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell, EmptyState, PageHeading } from "@/components/dashboard-shell";
import { InternshipHeader, InternshipMeta } from "@/components/internship-card";
import { Icon, Notice } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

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

  return <DashboardShell name={profile.full_name} role="Student" activeHref="/student/opportunities">
    <PageHeading title="Discover internships" description="Current openings from verified employers." action={<Link href="/student/matches" className="button button-secondary">View my matches</Link>} />
    <details className="panel mb-4" open={Boolean(search || mode) || undefined}>
      <summary className="min-h-11 px-4 py-2.5 text-sm font-semibold"><span className="inline-flex items-center gap-2"><Icon name="filter" size={17} />Search and filter</span></summary>
      <form method="get" className="grid items-end gap-3 border-t border-line p-4 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)_auto]">
        <label className="field-label">Search<input name="q" type="search" defaultValue={query.q ?? ""} maxLength={100} placeholder="Role, employer, or district" className="field-control" /></label>
        <label className="field-label">Work mode<select name="mode" defaultValue={mode} className="field-control"><option value="">All work modes</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
        <button className="button button-primary"><Icon name="search" size={17} /> Search</button>
      </form>
    </details>
    {(!openings || published.error) && <Notice tone="error" className="mb-4">Openings couldn’t load. Refresh to try again.</Notice>}
    <p className="mb-3 text-sm text-muted">{visibleInternships.length} available {visibleInternships.length === 1 ? "internship" : "internships"}</p>
    {visibleInternships.length ? <div className="panel divide-y divide-line">{visibleInternships.map((row) => {
      const term = allTerms.find((item) => item.id === row.current_terms_version_id);
      if (!term) return null;
      const employer = organizations?.find((item) => item.id === row.employer_profile_id);
      const termSkills = (requirements ?? []).filter((item) => item.internship_terms_version_id === term.id);
      const termCategoryIds = (termCategories ?? []).filter((item) => item.internship_terms_version_id === term.id).map((item) => item.skill_category_id);
      const names = (categories ?? []).filter((item) => termCategoryIds.includes(item.id));
      const isDemo = typeof term.additional_terms?.demoSeed === "string";
      const ppo = term.ppo === "not_available" ? "No PPO" : term.ppo === "case_by_case" ? "Conditional PPO" : "PPO available";
      const skillNames = termSkills.map((item) => skills?.find((skill) => skill.id === item.skill_id)?.name ?? item.skill_id);
      return <article key={row.id} className="p-4 sm:p-5">
        <InternshipHeader heading="h2" title={term.title} employer={employer?.organization_name ?? (isDemo ? "Demo employer" : "Verified employer")} demo={isDemo} />
        <InternshipMeta stipend={term.paid_status === "paid" ? stipend(term.guaranteed_stipend_paise, term.stipend_basis) : "Unpaid"}
          duration={`${term.duration_weeks ?? "—"} weeks`} hours={`${term.hours_per_week ?? "—"} hrs/week`}
          mode={term.work_mode === "onsite" ? "On-site" : term.work_mode} location={[term.city, term.district].filter(Boolean).join(", ")} />
        {skillNames.length > 0 && <p className="mt-2 text-sm text-muted">{skillNames.slice(0, 4).join(" · ")}{skillNames.length > 4 && ` · +${skillNames.length - 4} more`}</p>}
        <details className="mt-3 border-t border-line text-sm">
          <summary className="py-2.5 font-semibold text-brand">View internship details</summary>
          <p className="whitespace-pre-line leading-relaxed">{term.description}</p>
          {names.length > 0 && <p className="mt-2 text-muted">{names.map(({ name }) => name).join(" · ")}</p>}
          <p className="mt-3 text-muted">Starts {term.joining_date ?? "To be confirmed"} · Ends (exclusive) {term.end_date_exclusive ?? "—"} · {row.available_positions} {row.available_positions === 1 ? "seat" : "seats"}</p>
          <p className="mt-1 text-muted">{ppo}{term.ppo_conditions && ` · ${term.ppo_conditions}`}{term.stipend_frequency && ` · Paid ${term.stipend_frequency.replaceAll("_", " ")}`}</p>
          {termSkills.length > 0 && <ul className="mt-3 grid gap-1 text-muted sm:grid-cols-2">{termSkills.map((item, index) => <li key={item.skill_id}>{skillNames[index]} · {item.is_required ? "Required" : "Suggested"}{item.is_trainable && " · trainable"}</li>)}</ul>}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><h3 className="font-semibold">Responsibilities</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{term.responsibilities.map((value: string, index: number) => <li key={index}>{value}</li>)}</ul></div>
            <div><h3 className="font-semibold">Learning objectives</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{term.learning_objectives.map((value: string, index: number) => <li key={index}>{value}</li>)}</ul></div>
          </div>
          <p className="mt-3 text-muted">{term.total_internship_hours ?? "—"} total internship hours</p>
          <Link href={`/student/matches?opening=${row.id}#opening-${row.id}`} className="text-link mt-2 inline-flex min-h-10 items-center">See personalized matches →</Link>
        </details>
      </article>;
    })}</div> : <EmptyState title="No opportunities match yet" detail="Try a broader search or check back as verified employers publish new roles." href="/student/opportunities" action="Clear search" />}
  </DashboardShell>;
}
