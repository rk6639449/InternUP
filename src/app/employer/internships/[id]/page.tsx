import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DashboardShell, PageHeading, StatusBadge } from "@/components/dashboard-shell";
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

function list(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export default async function EmployerInternshipPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "employer" || profile.account_status !== "active") redirect("/restricted");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding");
  const { data: internship } = await s.from("internships").select("id,status,available_positions,shortlist_quota,current_terms_version_id,created_at").eq("id", id).eq("employer_profile_id", membership.employer_profile_id).maybeSingle();
  if (!internship) notFound();
  const [{ data: terms }, { data: draft }, stats] = await Promise.all([
    internship.current_terms_version_id ? s.from("internship_terms_versions").select("id,version_number,title,description,learning_objectives,responsibilities,mentor_name,mentor_role,work_mode,district,city,joining_date,duration_weeks,hours_per_week,end_date_exclusive,total_internship_hours,paid_status,guaranteed_stipend_paise,stipend_basis,stipend_frequency,ppo,ppo_conditions,additional_terms").eq("id", internship.current_terms_version_id).maybeSingle() : Promise.resolve({ data: null }),
    internship.status === "draft" ? s.from("internship_drafts").select("content,updated_at").eq("internship_id", id).maybeSingle() : Promise.resolve({ data: null }),
    loadRecruitmentStats(s).catch(() => []),
  ]);
  const seats = stats.find((row) => row.internship_id === id);
  const filled = internship.status === "published" && seats?.remaining_positions === 0;
  const content = draft?.content as Record<string, unknown> | null;
  const title = terms?.title ?? (typeof content?.title === "string" ? content.title : "Opportunity draft");
  const description = terms?.description ?? (typeof content?.description === "string" ? content.description : "No description added yet.");
  const responsibilities = terms?.responsibilities ?? list(content?.responsibilities);
  const objectives = terms?.learning_objectives ?? list(content?.learningObjectives);

  return <DashboardShell name={profile.full_name} role="Employer" items={nav} activeHref="/employer/internships">
    <PageHeading eyebrow="Employer workspace · Preview" title={title} description="Review the role information and published terms before sharing the opportunity with students." action={<Link href="/employer/internships" className="text-sm font-semibold text-emerald-800">← My internships</Link>} />
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <StatusBadge value={filled ? "Position filled" : internship.status} />
      <span className="text-sm text-slate-600">{terms && seats ? `${seats.remaining_positions} of ${seats.total_positions} seats remaining`
        : terms || typeof content?.availablePositions === "number" ? `${internship.available_positions} total positions` : "Positions not set"} · shortlist limit {internship.shortlist_quota}</span>
      {terms && <span className="text-sm text-slate-500">Terms version {terms.version_number}</span>}
      {internship.status === "draft" && <Link href={`/employer/post-internship?id=${id}`} className="ml-auto rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white">Edit draft</Link>}
    </div>
    <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
      <article className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">Role description</p><h2 className="mt-2 text-xl font-semibold">{title}</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">{description}</p><div className="mt-6 grid gap-5 sm:grid-cols-2"><div><h3 className="font-semibold">Responsibilities</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{responsibilities.length ? responsibilities.map((item: string, index: number) => <li key={index}>{item}</li>) : <li>Not added yet</li>}</ul></div><div><h3 className="font-semibold">Learning objectives</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">{objectives.length ? objectives.map((item: string, index: number) => <li key={index}>{item}</li>) : <li>Not added yet</li>}</ul></div></div></article>
      <aside className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Pakka Terms</h2>{terms ? <dl className="mt-4 space-y-3 text-sm"><div><dt className="text-slate-500">Stipend</dt><dd className="font-medium">{terms.paid_status === "unpaid" ? "Unpaid" : `₹${Math.round(Number(terms.guaranteed_stipend_paise) / 100).toLocaleString("en-IN")} / ${terms.stipend_basis} · ${terms.stipend_frequency?.replaceAll("_", " ")}`}</dd></div><div><dt className="text-slate-500">Duration</dt><dd className="font-medium">{terms.duration_weeks ?? "Needs confirmation"} weeks</dd></div><div><dt className="text-slate-500">Weekly hours</dt><dd className="font-medium">{terms.hours_per_week ?? "Needs confirmation"}</dd></div><div><dt className="text-slate-500">Joining date</dt><dd className="font-medium">{terms.joining_date ?? "Needs confirmation"} · End date (exclusive) {terms.end_date_exclusive ?? "—"}</dd></div><div><dt className="text-slate-500">PPO</dt><dd className="font-medium capitalize">{terms.ppo.replaceAll("_", " ")}{terms.ppo_conditions ? ` · ${terms.ppo_conditions}` : ""}</dd></div><div><dt className="text-slate-500">Location</dt><dd className="font-medium">{terms.work_mode}{terms.city || terms.district ? ` · ${[terms.city, terms.district].filter(Boolean).join(", ")}` : ""}</dd></div></dl> : <p className="mt-3 text-sm text-slate-500">This draft has no published terms version yet.</p>}{terms?.additional_terms?.pakkaWarnings && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Submitted for admin review because Pakka Terms detected a warning.</p>}</section>
        <section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Publishing state</h2>{internship.status === "published" && <Link href={`/employer/shortlists?internship=${id}`} className="mt-2 inline-block text-sm font-semibold text-emerald-800">{filled ? "View recruitment history →" : "View candidate recommendations →"}</Link>}<p className="mt-2 text-sm leading-6 text-slate-600">{filled ? "Students with confirmed seats can view their agreed terms in Applications / Offers." : internship.status === "published" ? "This verified listing is visible in the student opportunity view while recruitment is open." : internship.status === "pending_review" ? "An admin must review this posting before it appears to students." : internship.status === "draft" ? "This draft is private to your organization until it passes validation and is published." : "This posting is not available to students while it is paused or closed."}</p></section>
      </aside>
    </div>
  </DashboardShell>;
}
