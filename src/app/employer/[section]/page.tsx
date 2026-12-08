import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { employerChangeInternshipStatusAction } from "@/app/actions";
import { DashboardShell, EmptyState, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { loadEmployerOfferHistory, loadRecruitmentStats } from "@/features/shortlists/server";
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
const labels: Record<string, string> = { internships: "My internships", offers: "Offers", settings: "Settings" };
const descriptions: Record<string, string> = {
  internships: "Create, edit, and manage the opportunities owned by your organization.",

  offers: "Track offers associated with your organization’s internships.",
  settings: "Manage your employer workspace.",
};

function rupees(paise: number | string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(paise) / 100);
}

export default async function EmployerSection({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ error?: string; code?: string; saved?: string }> }) {
  const { section } = await params;
  const query = await searchParams;
  if (!labels[section]) notFound();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "employer") redirect(profile.role === "student" ? "/student/dashboard" : "/admin/dashboard");
  if (!profile.onboarding_completed) redirect("/employer/onboarding");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding?error=organization");

  const { data: internships } = await s.from("internships").select("id,status,available_positions,current_terms_version_id,admin_approved_terms_version_id,created_at").eq("employer_profile_id", membership.employer_profile_id).order("created_at", { ascending: false });
  const ids = internships?.map((row) => row.id) ?? [];
  const termsIds = internships?.map((row) => row.current_terms_version_id).filter((id): id is string => Boolean(id)) ?? [];
  const [{ data: terms }, { data: drafts }, offers, stats] = await Promise.all([
    termsIds.length ? s.from("internship_terms_versions").select("id,title,description,work_mode,district,duration_weeks,hours_per_week,joining_date,end_date_exclusive,total_internship_hours,paid_status,guaranteed_stipend_paise,stipend_basis,additional_terms").in("id", termsIds) : Promise.resolve({ data: [] }),
    ids.length ? s.from("internship_drafts").select("internship_id,content,updated_at").in("internship_id", ids) : Promise.resolve({ data: [] }),
    section === "offers" ? loadEmployerOfferHistory(s).catch(() => null) : [],
    section === "internships" ? loadRecruitmentStats(s).catch(() => []) : [],
  ]);
  const capacity = new Map(stats.map((item) => [item.internship_id, item]));

  let body: React.ReactNode;
  if (section === "internships") {
    body = internships?.length ? <div className="grid gap-4 lg:grid-cols-2">{internships.map((item) => {
      const term = terms?.find((row) => row.id === item.current_terms_version_id);
      const draft = drafts?.find((row) => row.internship_id === item.id);
      const draftContent = draft?.content as Record<string, unknown> | null;
      const title = term?.title ?? (typeof draftContent?.title === "string" ? draftContent.title : "Opportunity draft");
      const seats = capacity.get(item.id);
      const positions = term && seats ? `${seats.remaining_positions} of ${seats.total_positions} seats remaining`
        : term || typeof draftContent?.availablePositions === "number" ? `${item.available_positions} positions` : "Positions not set";
      const employerMayRepublish = (item.status === "paused" || item.status === "closed")
        && (!term?.additional_terms?.pakkaReviewRequired || item.admin_approved_terms_version_id === item.current_terms_version_id);
      return <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{title}</h2><StatusBadge value={item.status === "published" && seats?.remaining_positions === 0 ? "Position filled" : item.status} /></div>
        <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{term?.description ?? "Finish the draft details before submitting this opportunity."}</p>
        <p className="mt-4 text-xs text-slate-500">{positions}{term ? ` · ${term.duration_weeks ?? "—"} weeks · ${term.hours_per_week ?? "—"} hrs/week · ${term.work_mode}${term.district ? ` · ${term.district}` : ""} · ${term.paid_status === "paid" ? `${rupees(term.guaranteed_stipend_paise)} / ${term.stipend_basis}` : "unpaid"}` : " · Terms not submitted"}</p>
        <Link href={`/employer/internships/${item.id}`} className="mt-3 inline-flex text-sm font-semibold text-emerald-800">Preview terms →</Link>{item.status === "published" && <Link href={`/employer/shortlists?internship=${item.id}`} className="ml-4 mt-3 inline-flex text-sm font-semibold text-emerald-800">Candidate recommendations →</Link>}
        {item.status === "pending_review" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Pakka Terms flagged this role for admin review. It is not visible to students until approved.</p>}
        {item.status === "draft" && <Link href={`/employer/post-internship?id=${item.id}`} className="mt-4 inline-flex rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white">Continue draft</Link>}
        {item.status !== "draft" && item.status !== "rejected" && <div className="mt-4 flex flex-wrap gap-2">{employerMayRepublish && <StatusForm id={item.id} status="published" label="Publish again" />}{item.status !== "paused" && <StatusForm id={item.id} status="paused" label="Pause" />}{item.status !== "closed" && <StatusForm id={item.id} status="closed" label="Close" />}</div>}
      </article>;
    })}</div> : <EmptyState title="No internships yet" detail="Create an opportunity draft to define responsibilities, learning goals, and work terms." href="/employer/post-internship" action="Start a draft" />;
  } else if (section === "offers") {
    body = offers === null ? <p role="alert" className="text-sm text-rose-900">Offer history couldn’t load. Refresh to try again.</p>
      : offers.length ? <div className="space-y-3">{offers.map((offer) =>
      <article key={offer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div><h2 className="font-semibold">{offer.title}</h2><p className="mt-1 text-sm text-slate-500">{offer.accepted_at ? `Confirmed ${new Date(offer.accepted_at).toLocaleDateString("en-IN")}` : `Expires ${new Date(offer.expires_at).toLocaleDateString("en-IN")}`}</p>
          <Link href={`/employer/shortlists?internship=${offer.internship_id}`} className="mt-2 inline-flex text-sm font-semibold text-emerald-800">View recruitment →</Link></div>
        <StatusBadge value={offer.status} />
      </article>)}</div> : <EmptyState title="No offers yet" detail="Confirmed internships appear here when students accept their terms." href="/employer/shortlists" action="Review candidates" />;
  } else {
    body = <div className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-semibold">Account settings</h2><p className="mt-2 text-sm leading-6 text-slate-600">Update organization details and review verification status from the organization profile.</p><Link href="/employer/organization" className="mt-5 inline-flex rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">Organization profile</Link></div>;
  }

  return <DashboardShell name={profile.full_name} role="Employer" items={nav} activeHref={`/employer/${section}`}>
    <PageHeading eyebrow="Employer workspace" title={labels[section]} description={descriptions[section]} action={section === "internships" ? <Link href="/employer/post-internship" className="rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white">＋ New internship</Link> : undefined} />
    {query.saved && <p role="status" className="mb-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Your change was saved.</p>}
    {query.error && <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">Could not change this internship status. Check that your organization is verified before publishing.{query.code && <span className="ml-2 font-mono text-xs">Reference: {query.code}</span>}</p>}
    {body}
  </DashboardShell>;
}

function StatusForm({ id, status, label }: { id: string; status: "published" | "paused" | "closed"; label: string }) {
  return <form action={employerChangeInternshipStatusAction}><input type="hidden" name="internshipId" value={id} /><button name="status" value={status} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700">{label}</button></form>;
}
