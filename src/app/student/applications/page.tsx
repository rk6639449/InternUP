import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { respondToInternshipInvitation, updateRecruitmentContact } from "@/app/invitation-actions";
import { DashboardShell, EmptyState, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { RefreshMatches } from "@/components/refresh-matches";
import { ActionButton } from "@/components/action-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Notice } from "@/components/ui";
import { loadStudentInvitations, type StudentInvitation } from "@/features/shortlists/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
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
  const awaiting = invitations?.filter((item) => ["pending", "position_filled"].includes(item.state) || item.can_accept) ?? [];
  const confirmed = invitations?.filter((item) => item.confirmed) ?? [];
  const historical = invitations?.filter((item) => !item.confirmed && !awaiting.includes(item)) ?? [];
  const notice = query.invitation && Object.hasOwn(notices, query.invitation) ? notices[query.invitation] : undefined;

  return <DashboardShell name={profile.full_name} role="Student" activeHref="/student/applications">
    <PageHeading title="Applications and offers"
      action={<RefreshMatches label="Refresh inbox" pendingLabel="Refreshing inbox…" />} />
    <section id="invitations" className="mb-8 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold">Invitations</h2>
        {pending > 0 && <span className="text-sm text-muted">{pending} awaiting response</span>}
      </div>
      {notice && <Notice tone={notice.error ? "error" : "success"} className="mb-4">{notice.text}</Notice>}
      {invitations === null ? <Notice tone="error">The invitation inbox couldn’t load. Refresh to try again.</Notice>
        : invitations.length ? <div className="grid gap-6">
          {awaiting.length > 0 && <div className="panel divide-y divide-line">{awaiting.map((item) => <InvitationCard key={item.id} invitation={item} />)}</div>}
          {confirmed.length > 0 && <div><h3 className="mb-2 text-base font-semibold">Confirmed internships</h3><div className="panel divide-y divide-line">{confirmed.map((item) => <InvitationCard key={item.id} invitation={item} />)}</div></div>}
          {historical.length > 0 && <details className="panel" open={query.invitation ? true : undefined}>
            <summary className="min-h-11 px-4 py-3 text-sm font-semibold">Invitation history ({historical.length})</summary>
            <div className="divide-y divide-line border-t border-line">{historical.map((item) => <InvitationCard key={item.id} invitation={item} />)}</div>
          </details>}
        </div> : <EmptyState title="No invitations yet" detail="Invitations from employers will appear here." />}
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
  return <article id={`invitation-${invitation.id}`} className="scroll-mt-20 p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="font-semibold">{invitation.title}</h3>
        <p className="mt-1 text-sm text-slate-600">{invitation.employer_name}{invitation.is_demo && " · Hackathon demo"}</p>
      </div>
      <StatusBadge value={status} />
    </div>
    <p className="mt-3 text-sm text-slate-600">Invited {date.format(new Date(invitation.sent_at))}
      {invitation.responded_at && ` · Updated ${date.format(new Date(invitation.responded_at))}`}</p>
    <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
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
    {(invitation.can_accept || canDecline) && <div className="mt-4 flex flex-wrap gap-2.5">
      {invitation.can_accept && <ConfirmAction label="Review and accept" title="Confirm internship" variant="primary"
        description={`Accept ${invitation.title} with ${invitation.employer_name} starting ${invitation.joining_date}. This reserves a seat under the terms you reviewed.`}>
        <form action={respondToInternshipInvitation}><input type="hidden" name="invitationId" value={invitation.id} />
          <ActionButton name="decision" value="accepted" pendingLabel="Confirming…">Confirm internship</ActionButton>
        </form>
      </ConfirmAction>}
      {canDecline && <ConfirmAction label="Decline invitation" title="Decline this invitation?" description={`${invitation.employer_name} will see your response.`}>
        <form action={respondToInternshipInvitation}><input type="hidden" name="invitationId" value={invitation.id} />
          <ActionButton name="decision" value="declined" variant="danger" pendingLabel="Declining…">Decline invitation</ActionButton>
        </form>
      </ConfirmAction>}
    </div>}
    {invitation.confirmed && <section className="mt-4 rounded-lg bg-surface-quiet p-4 text-sm">
      <h4 className="font-semibold">Contact sharing</h4>
      {invitation.employer_email && <p className="mt-2 break-words">Employer contact · {invitation.employer_email}</p>}
      <p className="mt-2">{invitation.consented ? "Authorized members of the hiring organization can see your contact details."
        : "Share your contact email and any saved phone number with this hiring organization to exchange contact details."}</p>
      <form action={updateRecruitmentContact} className="mt-3">
        <input type="hidden" name="invitationId" value={invitation.id} />
        <ActionButton name="consent" value={invitation.consented ? "revoke" : "share"} variant="secondary" pendingLabel="Updating…">
          {invitation.consented ? "Revoke contact sharing" : "Share my contact details"}
        </ActionButton>
      </form>
    </section>}
  </article>;
}
