import Link from "next/link";
import { redirect } from "next/navigation";
import { adminResolveFlagAction, adminReviewEmployerAction, adminSetInternshipStatusAction } from "@/app/actions";
import { DashboardShell, PageHeading, StatCard, StatusBadge } from "@/components/dashboard-shell";
import { SkillSelector } from "@/components/skill-selector";
import { loadSkillCatalog } from "@/lib/skills/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const nav = [
  { label: "Overview", href: "/admin/dashboard", icon: "⌂" },
  { label: "Employer verification", href: "/admin/dashboard#verification", icon: "◉" },
  { label: "Internship review", href: "/admin/dashboard#internships", icon: "▤" },
  { label: "Trust & safety", href: "/admin/dashboard#flags", icon: "⚑" },
  { label: "Audit log", href: "/admin/dashboard#audit", icon: "⌁" },
  { label: "Skill catalog", href: "/admin/dashboard#skills", icon: "✳" },
];

function safeHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function date(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ error?: string; code?: string; reviewed?: string; updated?: string; flagged?: string; verification?: string }> }) {
  const query = await searchParams;
  const verificationFilter = ["pending", "under_review", "verified", "rejected", "all"].includes(query.verification ?? "") ? query.verification ?? "pending" : "pending";
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "platform_admin") redirect(profile.role === "student" ? "/student/dashboard" : profile.role === "employer" ? "/employer/dashboard" : "/restricted");

  const [studentCount, employerCount, internshipCount, pendingVerificationCount, pendingReviewCount, openFlagCount] = await Promise.all([
    s.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student").eq("account_status", "active"),
    s.from("employer_profiles").select("id", { count: "exact", head: true }),
    s.from("internships").select("id", { count: "exact", head: true }),
    s.from("employer_verifications").select("id", { count: "exact", head: true }).in("review_status", ["pending", "under_review"]),
    s.from("internships").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    s.from("internship_flags").select("id", { count: "exact", head: true }).in("status", ["open", "under_review"]),
  ]);

  const [{ data: verifications }, { data: internships }, { data: flags }, { data: audit }, catalog] = await Promise.all([
    (() => {
      let request = s.from("employer_verifications").select("id,employer_profile_id,submitted_by,gstin,udyam_registration,evidence_references,review_status,review_reason,created_at");
      if (verificationFilter !== "all") request = request.eq("review_status", verificationFilter);
      return request.order("created_at", { ascending: verificationFilter === "pending" || verificationFilter === "under_review" }).limit(50);
    })(),
    s.from("internships").select("id,employer_profile_id,status,available_positions,current_terms_version_id,created_at").in("status", ["pending_review", "published", "paused"]).order("created_at", { ascending: false }).limit(60),
    s.from("internship_flags").select("id,internship_id,reason_code,severity,source,status,safe_evidence,created_at").in("status", ["open", "under_review"]).order("severity", { ascending: false }).order("created_at", { ascending: true }).limit(50),
    s.from("audit_logs").select("id,actor_profile_id,action,entity_type,entity_id,created_at").order("created_at", { ascending: false }).limit(30),
    loadSkillCatalog(s),
  ]);

  const employerIds = [...new Set([...(verifications ?? []).map((row) => row.employer_profile_id), ...(internships ?? []).map((row) => row.employer_profile_id)])];
  const internshipIds = [...new Set([...(internships ?? []).map((row) => row.id), ...(flags ?? []).map((row) => row.internship_id)])];
  const termIds = [...new Set((internships ?? []).map((row) => row.current_terms_version_id).filter((id): id is string => Boolean(id)))];
  const submitterIds = [...new Set((verifications ?? []).map((row) => row.submitted_by))];
  const [{ data: organizations }, { data: terms }, { data: submitters }, { data: flagInternships }] = await Promise.all([
    employerIds.length ? s.from("employer_profiles").select("id,organization_name,industry,district,website_url,verification_status").in("id", employerIds) : Promise.resolve({ data: [] }),
    termIds.length ? s.from("internship_terms_versions").select("id,title,description,work_mode,district,paid_status,guaranteed_stipend_paise,additional_terms").in("id", termIds) : Promise.resolve({ data: [] }),
    submitterIds.length ? s.from("profiles").select("id,full_name").in("id", submitterIds) : Promise.resolve({ data: [] }),
    internshipIds.length ? s.from("internships").select("id,employer_profile_id,current_terms_version_id,status").in("id", internshipIds) : Promise.resolve({ data: [] }),
  ]);

  return <DashboardShell name={profile.full_name} role="Platform admin" items={nav}>
    <PageHeading eyebrow="Kasauti administration" title="Review workspace" description="Verify organizations, moderate postings, resolve safety flags, and inspect the append-only audit trail." />
    {(query.reviewed || query.updated || query.flagged) && <p role="status" className="mb-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">Your review decision was saved.</p>}
    {query.error && <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-900">The action failed. Review the selected record and try again.{query.code && <span className="ml-2 font-mono text-xs">Reference: {query.code}</span>}</p>}

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard label="Students" value={studentCount.count ?? 0} detail="Active student profiles" icon="◎" />
      <StatCard label="Organizations" value={employerCount.count ?? 0} detail="Employer profiles" icon="◉" />
      <StatCard label="Internships" value={internshipCount.count ?? 0} detail="All posting states" icon="▤" />
      <StatCard label="Verification queue" value={pendingVerificationCount.count ?? 0} detail="Awaiting an organization decision" icon="⌛" />
      <StatCard label="Pakka review" value={pendingReviewCount.count ?? 0} detail="Postings held for admin review" icon="⚑" />
      <StatCard label="Open safety flags" value={openFlagCount.count ?? 0} detail="Open or under review" icon="!" />
    </div>

    <section id="verification" className="mt-8 scroll-mt-24">
      <div className="mb-4"><h2 className="text-xl font-semibold">Employer verification</h2><p className="mt-1 text-sm text-slate-500">Confirm the organization details before enabling publishing.</p><nav aria-label="Employer verification filter" className="mt-4 flex flex-wrap gap-2">{[["pending","Pending"],["under_review","In review"],["verified","Verified"],["rejected","Rejected"],["all","All"]].map(([value,label])=><Link key={value} href={`/admin/dashboard?verification=${value}#verification`} aria-current={verificationFilter===value?"page":undefined} className={`rounded-full border px-3 py-1.5 text-sm ${verificationFilter===value?"border-emerald-800 bg-emerald-50 font-semibold text-emerald-950":"border-slate-200 text-slate-600"}`}>{label}</Link>)}</nav></div>
      {verifications?.length ? <div className="space-y-4">{verifications.map((item) => {
        const org = organizations?.find((row) => row.id === item.employer_profile_id);
        const submitter = submitters?.find((row) => row.id === item.submitted_by);
        return <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{org?.organization_name ?? "Organization"}</h3><p className="mt-1 text-sm text-slate-500">{org?.industry ?? "Industry not set"}{org?.district ? ` · ${org.district}` : ""} · Submitted by {submitter?.full_name ?? "employer user"} · {date(item.created_at)}</p></div><StatusBadge value={item.review_status} /></div>
          <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><p><span className="text-slate-500">GSTIN:</span> {item.gstin ?? "Not provided"}</p><p><span className="text-slate-500">Udyam:</span> {item.udyam_registration ?? "Not provided"}</p>{org?.website_url && <p><span className="text-slate-500">Website:</span> <a href={org.website_url} target="_blank" rel="noreferrer" className="text-emerald-800 underline">{org.website_url}</a></p>}</div>
          {item.evidence_references.length > 0 && <div className="mt-4"><h4 className="text-sm font-semibold">Evidence references</h4><ul className="mt-1 list-inside list-disc space-y-1 text-sm">{item.evidence_references.map((reference: string) => <li key={reference}>{safeHttpUrl(reference) ? <a href={reference} target="_blank" rel="noreferrer" className="break-all text-emerald-800 underline">{reference}</a> : <span className="break-all text-slate-600">{reference}</span>}</li>)}</ul></div>}
          {item.review_reason && <p className="mt-3 text-sm text-rose-800">Previous reviewer note: {item.review_reason}</p>}
          {(["pending", "under_review"].includes(item.review_status)) ? <form action={adminReviewEmployerAction} className="mt-5 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"><input type="hidden" name="verificationId" value={item.id} /><label className="text-sm font-medium">Reviewer note<textarea name="reason" rows={2} maxLength={1000} placeholder="Required when rejecting" className="mt-1 block w-full rounded-lg border border-slate-300 p-2.5 font-normal" /></label><div><button name="decision" value="verified" className="rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Verify employer</button><p className="mt-1 text-xs text-slate-500">Reject needs a reason (5+ characters).</p></div><button name="decision" value="rejected" className="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-800">Reject</button></form> : <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">Decision: <span className="font-semibold capitalize">{item.review_status}</span>{item.review_reason ? ` · ${item.review_reason}` : ""}</p>}
        </article>;
      })}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No employer verifications are waiting for review.</div>}
    </section>

    <section id="internships" className="mt-10 scroll-mt-24">
      <div className="mb-4"><h2 className="text-xl font-semibold">Internship review</h2><p className="mt-1 text-sm text-slate-500">Pakka Terms warnings hold a posting until an admin approves it.</p></div>
      {internships?.length ? <div className="space-y-4">{internships.map((item) => {
        const term = terms?.find((row) => row.id === item.current_terms_version_id);
        const org = organizations?.find((row) => row.id === item.employer_profile_id);
        return <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{term?.title ?? "Posting awaiting terms"}</h3><p className="mt-1 text-sm text-slate-500">{org?.organization_name ?? "Organization"} · {item.available_positions} positions · Created {date(item.created_at)}</p></div><StatusBadge value={item.status} /></div>
          {term && <><p className="mt-4 text-sm leading-6 text-slate-600">{term.description}</p><div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600"><span className="rounded-full bg-slate-100 px-3 py-1.5">{term.work_mode}</span><span className="rounded-full bg-slate-100 px-3 py-1.5">{term.paid_status === "paid" ? `₹${Math.round(Number(term.guaranteed_stipend_paise) / 100).toLocaleString("en-IN")} stipend` : "Unpaid"}</span>{term.district && <span className="rounded-full bg-slate-100 px-3 py-1.5">{term.district}</span>}</div>{Array.isArray(term.additional_terms?.pakkaWarnings) && term.additional_terms.pakkaWarnings.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-amber-900">{term.additional_terms.pakkaWarnings.map((warning: unknown, index: number) => <li key={index}>{String(warning)}</li>)}</ul>}</>}
          <form action={adminSetInternshipStatusAction} className="mt-5 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4"><input type="hidden" name="internshipId" value={item.id} /><label className="text-sm font-medium">Decision note<input name="reason" maxLength={500} placeholder="Required to reject" className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label>{item.status !== "published" && term && <button name="status" value="published" className="rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Approve & publish</button>}{item.status !== "paused" && <button name="status" value="paused" className="rounded-lg border border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-900">Pause</button>}{item.status !== "closed" && <button name="status" value="closed" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Close</button>}{item.status !== "rejected" && <button name="status" value="rejected" className="rounded-lg border border-rose-300 px-4 py-2.5 text-sm font-semibold text-rose-800">Reject</button>}</form>
        </article>;
      })}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No internships need moderation.</div>}
    </section>

    <section id="flags" className="mt-10 scroll-mt-24">
      <div className="mb-4"><h2 className="text-xl font-semibold">Trust and safety</h2><p className="mt-1 text-sm text-slate-500">Automated Pakka checks and student reports appear here.</p></div>
      {flags?.length ? <div className="space-y-3">{flags.map((flag) => {
        const internship = flagInternships?.find((row) => row.id === flag.internship_id);
        const term = terms?.find((row) => row.id === internship?.current_terms_version_id);
        const org = organizations?.find((row) => row.id === internship?.employer_profile_id);
        return <article key={flag.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">{flag.reason_code.replaceAll("_", " ")}</h3><p className="mt-1 text-sm text-slate-500">{term?.title ?? "Internship"} · {org?.organization_name ?? "Organization"} · Severity {flag.severity} · {flag.source.replaceAll("_", " ")}</p></div><StatusBadge value={flag.status} /></div><pre className="mt-3 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-600">{JSON.stringify(flag.safe_evidence, null, 2)}</pre><form action={adminResolveFlagAction} className="mt-4 flex flex-wrap items-end gap-2"><input type="hidden" name="flagId" value={flag.id} /><label className="min-w-64 flex-1 text-sm font-medium">Resolution note<input name="note" minLength={5} maxLength={2000} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" /></label><button name="resolution" value="resolved" className="rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Resolve</button><button name="resolution" value="dismissed" className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold">Dismiss</button></form></article>;
      })}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No open flags or reports.</div>}
    </section>

    <section id="skills" className="mt-10 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-semibold">Skill catalog</h2>
      {catalog && <p className="my-3 text-sm text-slate-600">
        {catalog.categories.length} active categories · {catalog.skills.length} canonical skills · {catalog.aliasCount} aliases
      </p>}
      <SkillSelector catalog={catalog} label="Canonical skills and aliases" />
    </section>

    <section id="audit" className="mt-10 scroll-mt-24">
      <div className="mb-4"><h2 className="text-xl font-semibold">Recent audit activity</h2><p className="mt-1 text-sm text-slate-500">Security events are append-only and exclude raw applicant data.</p></div>
      {audit?.length ? <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><ul className="divide-y divide-slate-100">{audit.map((entry) => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm"><span className="font-medium">{entry.action.replaceAll(".", " · ")}</span><span className="text-slate-500">{entry.entity_type} · {entry.entity_id ? `${entry.entity_id.slice(0, 8)}…` : ""} · {date(entry.created_at)}</span></li>)}</ul></div> : <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No audit events yet.</p>}
    </section>
  </DashboardShell>;
}
