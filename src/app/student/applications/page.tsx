import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { respondToInternshipInvitation, updateRecruitmentContact } from "@/app/invitation-actions";
import { DashboardShell, EmptyState, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { RefreshMatches } from "@/components/refresh-matches";
import { loadStudentInvitations, type StudentInvitation } from "@/features/shortlists/server";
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

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const currency = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2, style: "currency", currency: "INR" });
const notices: Record<string, { text: string; error?: boolean }> = {
  accepted: { text: "Internship confirmed. Your seat and the agreed terms are saved." },
  declined: { text: "Invitation declined. The employer can see your response." },
  unavailable: { text: "The invitation was already answered or the invited terms are no longer available.", error: true },
  expired: { text: "This invitation has expired. The internship or invited terms are no longer available.", error: true },
  position_filled: { text: "All positions have been filled for this internship.", error: true },
  conflict: { text: "These dates overlap another confirmed internship. Review your commitments before accepting.", error: true },
  share: { text: "Your contact details are shared with this employer." },
  revoke: { text: "Contact sharing has been turned off for this employer." },
  contact_error: { text: "Contact sharing could not be updated. Refresh and try again.", error: true },
  error: { text: "Your response could not be saved. Refresh and try again.", error: true },
};

type Query = Promise<{ invitation?: string }>;
export default function Page({ searchParams }: { searchParams: Query }) {
  return <Suspense fallback={<p role="status" className="p-6">Loading applications and invitations…</p>}>
    <StudentApplications searchParams={searchParams} />
  </Suspense>;
}

async function StudentApplications({ searchParams }: { searchParams: Query }) {
  await io();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed")
    .eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "student" || profile.account_status !== "active") redirect("/restricted");
  if (!profile.onboarding_completed) redirect("/student/onboarding");

  const [query, invitations, interests, offers] = await Promise.all([
    searchParams,
    loadStudentInvitations(s).catch(() => null),
    s.from("match_interests").select("id,internship_terms_version_id,student_interested_at,employer_interested_at")
      .eq("student_profile_id", user.id).order("created_at", { ascending: false }),
    s.from("internship_offers").select("id,internship_terms_version_id,status,offered_stipend_paise,expires_at,terms_snapshot")
      .eq("student_profile_id", user.id).order("created_at", { ascending: false }),
  ]);
  const versionIds = [...new Set([
    ...(interests.data ?? []).map((item) => item.internship_terms_version_id),
    ...(offers.data ?? []).map((item) => item.internship_terms_version_id),
  ])];
  const { data: terms } = versionIds.length
    ? await s.from("internship_terms_versions").select("id,title").in("id", versionIds) : { data: [] };
  const titles = new Map((terms ?? []).map((term) => [term.id, term.title]));
  const linkedOffers = new Set(invitations?.flatMap((invitation) => invitation.offer_id ? [invitation.offer_id] : []));
  const linkedTerms = new Set((offers.data ?? []).filter((item) => linkedOffers.has(item.id)).map((item) => item.internship_terms_version_id));
  const separateInterests = (interests.data ?? []).filter((item) => !linkedTerms.has(item.internship_terms_version_id));
  const separateOffers = (offers.data ?? []).filter((item) => !linkedOffers.has(item.id));
  const pending = invitations?.filter((invitation) => invitation.state === "pending").length ?? 0;
  const notice = query.invitation && Object.hasOwn(notices, query.invitation) ? notices[query.invitation] : undefined;

  return <DashboardShell name={profile.full_name} role="Student" items={nav} activeHref="/student/applications">
    <PageHeading eyebrow="Student workspace" title="Applications and offers"
      description="Review invitations and track offers from employers."
      action={<RefreshMatches label="Refresh inbox" pendingLabel="Refreshing inbox…" />} />
    <section id="invitations" className="mb-8 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">Invitations</h2>
        {pending > 0 && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-950">{pending} awaiting response</span>}
      </div>
      {notice && <p role={notice.error ? "alert" : "status"} className={`mb-4 rounded-lg p-3 text-sm ${notice.error ? "bg-rose-50 text-rose-900" : "bg-emerald-50 text-emerald-900"}`}>{notice.text}</p>}
      {invitations === null ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900">The invitation inbox could not load. Refresh to try again.</p>
        : invitations.length ? <div className="grid gap-3">
          {invitations.map((invitation) => <InvitationCard key={invitation.id} invitation={invitation} />)}
        </div> : <EmptyState title="No invitations yet" detail="When an employer invites you to discuss an internship, it will appear here." />}
    </section>
    <section className="grid gap-3">
      <h2 className="text-lg font-semibold">Other applications and offers</h2>
      {interests.error || offers.error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900">Some applications or offers couldn’t load. Refresh to try again.</p> : <>
        {separateInterests.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
          <div><h3 className="font-semibold">{titles.get(item.internship_terms_version_id) ?? "Internship"}</h3>
            <p className="mt-1 text-sm text-slate-600">Interest shared {item.student_interested_at ? date.format(new Date(item.student_interested_at)) : "pending"} · Employer interest {item.employer_interested_at ? "received" : "pending"}</p>
          </div>
        </article>)}
        {separateOffers.map((offer) => {
          const snapshot = offer.terms_snapshot;
          const snapshotTitle = snapshot && typeof snapshot === "object" && typeof snapshot.title === "string" ? snapshot.title : null;
          return <article key={offer.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div><h3 className="font-semibold">{titles.get(offer.internship_terms_version_id) ?? snapshotTitle ?? "Internship offer"}</h3>
              <p className="mt-1 text-sm text-slate-600">{currency.format(Number(offer.offered_stipend_paise) / 100)} stipend · Expires {date.format(new Date(offer.expires_at))}</p>
            </div>
            <StatusBadge value={offer.status} />
          </article>;
        })}
        {!separateInterests.length && !separateOffers.length && <EmptyState title="No other applications or offers" detail="Browse your matches to find more internships." href="/student/matches" action="View matches" />}
      </>}
    </section>
  </DashboardShell>;
}

function InvitationCard({ invitation }: { invitation: StudentInvitation }) {
  const stipend = invitation.stipend_paise > 0 ? `${currency.format(invitation.stipend_paise / 100)}${invitation.stipend_basis ? ` / ${invitation.stipend_basis}` : ""}` : "Unpaid";
  const ppo = invitation.ppo === "available" ? "Available" : invitation.ppo === "case_by_case" ? "Case by case" : "Unavailable";
  const canDecline = invitation.state === "pending" || invitation.state === "position_filled";
  const status = invitation.state === "pending" ? "Awaiting response" : invitation.state === "accepted" && !invitation.confirmed ? "Earlier acceptance" : invitation.state;
  return <article id={`invitation-${invitation.id}`} className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-semibold">{invitation.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{invitation.employer_name}{invitation.is_demo && " · Hackathon demo"}</p>
      </div>
      <StatusBadge value={status} />
    </div>
    <p className="mt-3 text-sm text-slate-600">Invited {date.format(new Date(invitation.sent_at))}
      {invitation.responded_at && ` · Updated ${date.format(new Date(invitation.responded_at))}`}</p>
    <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
      <div><dt className="text-slate-600">Joining date</dt><dd className="font-semibold">{invitation.joining_date ?? "Unavailable"}</dd></div>
      <div><dt className="text-slate-600">End date (exclusive)</dt><dd className="font-semibold">{invitation.end_date ?? "Unavailable"}</dd></div>
      <div><dt className="text-slate-600">Duration</dt><dd className="font-semibold">{invitation.weeks ? `${invitation.weeks} weeks` : "Unavailable"}</dd></div>
      <div><dt className="text-slate-600">Working hours</dt><dd className="font-semibold">{invitation.weekly_hours ? `${invitation.weekly_hours} hrs/week` : "Unavailable"}</dd></div>
      <div><dt className="text-slate-600">Stipend</dt><dd className="font-semibold">{stipend}</dd></div>
      <div><dt className="text-slate-600">Work mode</dt><dd className="font-semibold capitalize">{invitation.mode === "onsite" ? "On-site" : invitation.mode}</dd></div>
      <div><dt className="text-slate-600">PPO</dt><dd className="font-semibold">{ppo}</dd></div>
      {invitation.ppo_conditions && <div className="col-span-full"><dt className="text-slate-600">PPO terms</dt><dd>{invitation.ppo_conditions}</dd></div>}
    </dl>
    {invitation.state === "accepted" && !invitation.confirmed && <p className="mt-3 text-sm text-slate-600">Your earlier response recorded interest. Confirm the terms to reserve a seat when available.</p>}
    {invitation.can_accept && <details className="mt-4 rounded-xl border border-slate-200 p-4">
      <summary className="cursor-pointer text-sm font-semibold text-emerald-900">Review and accept</summary>
      <p className="mt-2 text-sm text-slate-700">Confirm {invitation.title} with {invitation.employer_name} under the terms above. Acceptance reserves a seat and adds the fixed dates to your commitments.</p>
      <form action={respondToInternshipInvitation} className="mt-3">
        <input type="hidden" name="invitationId" value={invitation.id} />
        <button name="decision" value="accepted" className="rounded-lg bg-emerald-900 px-4 py-2 text-sm font-semibold text-white">Confirm internship</button>
      </form>
    </details>}
    {canDecline && <form action={respondToInternshipInvitation} className="mt-3">
      <input type="hidden" name="invitationId" value={invitation.id} />
      <button name="decision" value="declined" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Decline invitation</button>
    </form>}
    {invitation.confirmed && <section className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-950">
      <h4 className="font-semibold">Contact sharing</h4>
      {invitation.employer_email && <p className="mt-2 break-words">Employer contact · {invitation.employer_email}</p>}
      <p className="mt-2">{invitation.consented ? "Authorized members of the hiring organization can see your contact details."
        : "Share your contact email and any saved phone number with this hiring organization to exchange contact details."}</p>
      <form action={updateRecruitmentContact} className="mt-3">
        <input type="hidden" name="invitationId" value={invitation.id} />
        <button name="consent" value={invitation.consented ? "revoke" : "share"} className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold">
          {invitation.consented ? "Revoke contact sharing" : "Share my contact details"}
        </button>
      </form>
    </section>}
  </article>;
}
