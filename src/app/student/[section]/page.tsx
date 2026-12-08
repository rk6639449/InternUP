import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { saveStudentTaxonomyAction } from "@/app/actions";
import { DashboardShell, EmptyState, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { StudentTaxonomyFields } from "@/components/student-taxonomy-fields";
import { loadStudentTaxonomy } from "@/lib/skills/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const nav = [{label:"Overview",href:"/student/dashboard",icon:"⌂"},{label:"Opportunities",href:"/student/opportunities",icon:"✦"},{label:"My Matches",href:"/student/matches",icon:"⇄"},{label:"Skill Passport",href:"/student/skills",icon:"✳"},{label:"Applications / Offers",href:"/student/applications",icon:"▤"},{label:"My Profile",href:"/student/onboarding",icon:"◉"},{label:"Settings",href:"/student/settings",icon:"⚙"}];
const labels: Record<string,string>={matches:"My matches",skills:"Skill Passport",applications:"Applications and offers",settings:"Settings"};

export default async function StudentSection({ params, searchParams }: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ taxonomy?: string }>;
}) {
  const {section}=await params;
  if(!labels[section]) notFound();
  const s=await createClient(); const {data:{user}}=await s.auth.getUser(); if(!user) redirect("/login");
  const {data:p}=await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id",user.id).maybeSingle();
  if(!p||p.account_status!=="active") redirect("/restricted");
  if(p.role!=="student") redirect(p.role==="employer"?"/employer/dashboard":"/admin/dashboard");
  if(!p.onboarding_completed) redirect("/student/onboarding");
  let body: React.ReactNode;
  if(section==="skills") {
    const [selection, query] = await Promise.all([loadStudentTaxonomy(s, user.id), searchParams]);
    body = <form action={saveStudentTaxonomyAction} className="space-y-4">
      {query.taxonomy === "saved" && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Career interests and skills saved.</p>}
      {query.taxonomy === "error" && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">Could not save. Reload the catalog and try again.</p>}
      <StudentTaxonomyFields initial={selection} />
      <button disabled={!selection} className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Save interests and skills</button>
    </form>;
  } else if(section==="applications") {
    const [{data:interests},{data:offers}]=await Promise.all([s.from("match_interests").select("id,internship_id,student_interested_at,employer_interested_at").eq("student_profile_id",user.id).order("created_at",{ascending:false}),s.from("internship_offers").select("id,internship_id,status,offered_stipend_paise,expires_at").eq("student_profile_id",user.id).order("created_at",{ascending:false})]);
    const ids=[...new Set([...(interests??[]).map(x=>x.internship_id),...(offers??[]).map(x=>x.internship_id)])];
    const {data:roles}=ids.length?await s.from("internship_terms_versions").select("internship_id,title").in("internship_id",ids):{data:[]};
    body=(interests?.length||offers?.length)?<div className="space-y-3">{(interests??[]).map(x=><article key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5"><div><h2 className="font-semibold">{roles?.find(r=>r.internship_id===x.internship_id)?.title??"Internship"}</h2><p className="mt-1 text-sm text-slate-500">Interest shared {x.student_interested_at?new Date(x.student_interested_at).toLocaleDateString("en-IN"):"not yet shared"} · Employer interest {x.employer_interested_at?"received":"pending"}</p></div><StatusBadge value={x.employer_interested_at?"under_review":"pending"}/></article>)}{(offers??[]).map(x=><article key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5"><div><h2 className="font-semibold">{roles?.find(r=>r.internship_id===x.internship_id)?.title??"Internship offer"}</h2><p className="mt-1 text-sm text-slate-500">₹{Math.round(Number(x.offered_stipend_paise)/100).toLocaleString("en-IN")} stipend · Expires {new Date(x.expires_at).toLocaleDateString("en-IN")}</p></div><StatusBadge value={x.status}/></article>)}</div>:<EmptyState title="No applications yet" detail="Relevant opportunities and offers will appear here as you share interest." href="/student/matches" action="View matches"/>;
  } else if(section==="matches") {
    const {data:rows}=await s.from("match_results").select("id,internship_id,internship_terms_version_id,reciprocal_score,eligibility,calculated_at").eq("student_profile_id",user.id).eq("is_current",true).order("reciprocal_score",{ascending:false});
    const termIds=rows?.map(x=>x.internship_terms_version_id)??[];
    const {data:terms}=termIds.length?await s.from("internship_terms_versions").select("id,title,description,work_mode,district,guaranteed_stipend_paise").in("id",termIds):{data:[]};
    body=rows?.length?<div className="grid gap-4 lg:grid-cols-2">{rows.map(x=>{const term=terms?.find(t=>t.id===x.internship_terms_version_id);return <article key={x.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-4"><h2 className="font-semibold">{term?.title??"Matched opportunity"}</h2><StatusBadge value={x.eligibility}/></div><p className="mt-3 text-sm leading-6 text-slate-600">{term?.description??"Details will be available soon."}</p><div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-600"><span className="rounded-full bg-slate-100 px-3 py-1.5">{term?.work_mode?.replaceAll("_"," ")??"Not specified"}</span>{term?.district&&<span className="rounded-full bg-slate-100 px-3 py-1.5">{term.district}</span>}<span className="rounded-full bg-slate-100 px-3 py-1.5">₹{Math.round(Number(term?.guaranteed_stipend_paise??0)/100).toLocaleString("en-IN")} stipend</span></div><p className="mt-4 text-xs text-slate-500">Match score: {Math.round(Number(x.reciprocal_score)*100)}% · Calculated {new Date(x.calculated_at).toLocaleDateString("en-IN")}</p></article>})}</div>:<EmptyState title="No current matches yet" detail="As employers publish eligible opportunities and your profile is completed, match results will show up here." href="/student/onboarding" action="Review my profile"/>;
  } else {
    body=<div className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Account and profile settings</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Keep your profile current to improve the relevance of opportunities. Your personal information is shared only through the platform’s consent flow.</p><Link href="/student/onboarding" className="mt-5 inline-flex rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">Edit profile</Link></div>;
  }
  return <DashboardShell name={p.full_name} role="Student" items={nav} activeHref={`/student/${section}`}><PageHeading eyebrow="Student workspace" title={labels[section]} description={section==="matches"?"Review opportunities matched to your profile.":section==="skills"?"Manage the skills you have declared.":section==="applications"?"Track the interest you have shared and offers you have received.":"Manage your Kasauti profile."}/>{body}</DashboardShell>;
}
