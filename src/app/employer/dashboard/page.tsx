import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell, PageHeading, StatCard, StatusBadge } from "@/components/dashboard-shell";
import { loadRecruitmentStats } from "@/features/shortlists/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
const nav = [
  { label: "Overview", href: "/employer/dashboard", icon: "⌂" },
  { label: "Post Internship", href: "/employer/post-internship", icon: "＋" },
  { label: "My Internships", href: "/employer/internships", icon: "▤" },
  { label: "Candidate Recommendations", href: "/employer/shortlists", icon: "◎" },
  { label: "Offers", href: "/employer/offers", icon: "✉" },
  { label: "Organization Profile", href: "/employer/organization", icon: "◉" },
  { label: "Settings", href: "/employer/settings", icon: "⚙" },
];

export default function Page() {
  return <Suspense fallback={<p role="status" className="p-6">Loading your employer dashboard…</p>}><EmployerDashboard /></Suspense>;
}

async function EmployerDashboard() {
  await io();
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await client.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "employer") redirect(profile.role === "student" ? "/student/dashboard" : "/admin/dashboard");
  if (!profile.onboarding_completed) redirect("/employer/onboarding");
  const { data: membership } = await client.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding?error=organization");

  const [{ data: organization }, stats] = await Promise.all([
    client.from("employer_profiles").select("organization_name,industry,district,verification_status").eq("id", membership.employer_profile_id).maybeSingle(),
    loadRecruitmentStats(client).catch(() => null),
  ]);
  const draftCount = stats?.filter(({ status }) => status === "draft").length;
  const publishedCount = stats?.filter(({ status }) => status === "published").length;
  const shortlistCount = stats?.reduce((count, row) => count + row.shortlist_count, 0);
  const acceptedCount = stats?.reduce((count, row) => count + row.accepted_count, 0);

  return <DashboardShell name={profile.full_name} role="Employer" items={nav} activeHref="/employer/dashboard">
    <PageHeading eyebrow="Employer workspace" title={`Welcome, ${profile.full_name.split(" ")[0]}`} description="Manage your organization and track internship recruitment."
      action={<Link href="/employer/organization" className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">Edit organization</Link>} />
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
      <span className="font-medium">Organization verification</span><StatusBadge value={organization?.verification_status ?? "pending"} />
    </div>
    {!stats && <p role="alert" className="mb-4 text-sm text-rose-900">Recruitment counts couldn’t load. Refresh to try again.</p>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Draft internships" value={draftCount ?? "—"} detail="Saved opportunities" icon="▤" />
      <StatCard label="Published" value={publishedCount ?? "—"} detail="Published internships" icon="↗" />
      <StatCard label="Private shortlist" value={shortlistCount ?? "—"} detail="Saved candidates and invitations" icon="◎" />
      <StatCard label="Accepted offers" value={acceptedCount ?? "—"} detail="Confirmed internships" icon="✉" />
    </div>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold">Organization</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Name</dt><dd>{organization?.organization_name ?? "Not configured"}</dd></div>
          <div><dt className="text-slate-500">Industry</dt><dd>{organization?.industry ?? "—"}</dd></div>
          <div><dt className="text-slate-500">District</dt><dd>{organization?.district ?? "—"}</dd></div>
        </dl>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">My internships</h2><Link href="/employer/internships" className="text-sm font-semibold text-emerald-800">View all →</Link></div>
        {stats?.length ? <ul className="mt-4 divide-y divide-slate-100">{stats.slice(0, 4).map((row) => <li key={row.internship_id} className="flex items-center justify-between gap-3 py-3">
          <div><p className="text-sm font-medium">{row.title}</p><p className="text-xs text-slate-600">{row.remaining_positions} of {row.total_positions} seats remaining</p></div>
          <StatusBadge value={row.status === "published" && row.remaining_positions === 0 ? "Position filled" : row.status} />
        </li>)}</ul> : <Link href="/employer/post-internship" className="mt-4 inline-flex text-sm font-semibold text-emerald-800">Create an internship →</Link>}
      </section>
    </div>
  </DashboardShell>;
}
