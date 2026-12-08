import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DashboardShell, PageHeading } from "@/components/dashboard-shell";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const nav = [{label:"Overview",href:"/student/dashboard",icon:"⌂"},{label:"Opportunities",href:"/student/opportunities",icon:"✦"},{label:"My Matches",href:"/student/matches",icon:"⇄"},{label:"Skill Passport",href:"/student/skills",icon:"✳"},{label:"Applications / Offers",href:"/student/applications",icon:"▤"},{label:"My Profile",href:"/student/onboarding",icon:"◉"},{label:"Settings",href:"/student/settings",icon:"⚙"}];
export default async function StudentSection({ params }: { params: Promise<{ section: string }> }) {
  const {section}=await params;
  if(section!=="settings") notFound();
  const s=await createClient(); const {data:{user}}=await s.auth.getUser(); if(!user) redirect("/login");
  const {data:p}=await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id",user.id).maybeSingle();
  if(!p||p.account_status!=="active") redirect("/restricted");
  if(p.role!=="student") redirect(p.role==="employer"?"/employer/dashboard":"/admin/dashboard");
  if(!p.onboarding_completed) redirect("/student/onboarding");
  return <DashboardShell name={p.full_name} role="Student" items={nav} activeHref="/student/settings">
    <PageHeading eyebrow="Student workspace" title="Settings" description="Manage your Kasauti profile." />
    <div className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Account and profile settings</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Keep your profile current to improve the relevance of opportunities. Your personal information is shared only through the platform’s consent flow.</p><Link href="/student/onboarding" className="mt-5 inline-flex rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">Edit profile</Link></div>
  </DashboardShell>;
}
