import Link from "next/link";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { updatePrivateShortlist } from "@/app/invitation-actions";
import { DashboardShell, EmptyState, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { MatchBadge, MatchReasons, MatchSkills, percentage } from "@/components/match-summary";
import { RefreshMatches } from "@/components/refresh-matches";
import { ActionButton } from "@/components/action-button";
import { ConfirmAction } from "@/components/confirm-action";
import { Notice } from "@/components/ui";
import { indiaToday } from "@/features/matching/constraints";
import { evaluatePair, rankEmployer } from "@/features/matching/matching";
import { loadEmployerCandidates, loadFairSpreadOrder, loadMatchOpenings } from "@/features/matching/server";
import type { Match, Opening } from "@/features/matching/types";
import { loadPrivateShortlist, loadRecruitmentStats } from "@/features/shortlists/server";
import { createClient } from "@/lib/supabase/server";

export const instant = false;
type Query = Promise<{ internship?: string; update?: string; sort?: string }>;
const feedback: Record<string, { message: string; error?: boolean }> = {
  shortlist: { message: "Candidate saved privately." },
  invite: { message: "Invitation sent to the student’s Applications / Offers inbox." },
  withdraw: { message: "Invitation withdrawn. The student can see the updated status." },
  archive: { message: "Candidate removed from the shortlist." },
  limit: { message: "This internship’s shortlist is full. Remove an unsent candidate to make room.", error: true },
  unavailable: { message: "This opening or candidate is no longer available. Refresh the recommendations.", error: true },
  invalid: { message: "This shortlist action was not valid. Refresh the recommendations.", error: true },
  error: { message: "The shortlist could not be updated. Try again.", error: true },
};
export default function Page({ searchParams }: { searchParams: Query }) {
  return <Suspense fallback={<p role="status" className="p-6">Calculating candidate recommendations…</p>}>
    <CandidateRecommendations searchParams={searchParams} />
  </Suspense>;
}

async function CandidateRecommendations({ searchParams }: { searchParams: Query }) {
  await io();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "employer") redirect("/restricted");
  if (!profile.onboarding_completed) redirect("/employer/onboarding");
  const query = await searchParams;
  const sort = query.sort === "highest" ? "highest" : "recommended";
  const [loaded, entries, stats] = await Promise.all([
    loadMatchOpenings(s).catch(() => null),
    loadPrivateShortlist(s).catch(() => null),
    loadRecruitmentStats(s).catch(() => null),
  ]);
  const options = new Map((loaded ?? []).map(({ id, title }) => [id, title]));
  for (const item of stats ?? []) {
    if (item.status !== "draft" && !options.has(item.internship_id)) options.set(item.internship_id, item.title);
  }
  for (const entry of entries ?? []) {
    if (!options.has(entry.internship_id)) options.set(entry.internship_id, entry.title);
  }
  if (loaded && entries && stats && query.internship && !options.has(query.internship)) notFound();
  const today = indiaToday();
  const openings = (loaded ?? []).filter(({ start, positions }) => start && start >= today && positions > 0);
  const internshipId = query.internship ?? openings[0]?.id ?? options.keys().next().value;
  const opening = openings.find(({ id }) => id === internshipId);
  const [candidates, allocation] = await Promise.all([
    opening ? loadEmployerCandidates(s, opening).catch(() => null) : [],
    opening && sort === "recommended" ? loadFairSpreadOrder(opening.id, today).catch(() => null) : [],
  ]);
  const scored = opening ? (candidates ?? []).map((candidate) => ({
    match: evaluatePair(candidate, opening, today),
  })) : [];
  const matches = scored.filter(({ match }) => match.eligibility === "eligible" && match.reciprocalScore !== null)
    .sort((a, b) => rankEmployer(a.match, b.match));
  if (allocation?.length) {
    const rank = new Map(allocation.map((code, index) => [code, index]));
    matches.sort((a, b) => (rank.get(a.match.studentId) ?? Infinity) - (rank.get(b.match.studentId) ?? Infinity)
      || rankEmployer(a.match, b.match));
  }
  const shortlist = (entries ?? []).filter((entry) => entry.internship_id === internshipId);
  const stateByCandidate = new Map(shortlist.map((entry) => [entry.candidate_code, entry.state]));
  const eligibleCodes = new Set(matches.map(({ match }) => match.studentId));
  const scoreByCandidate = new Map(scored.map(({ match }) => [match.studentId, match]));
  const notice = query.update && Object.hasOwn(feedback, query.update) ? feedback[query.update] : undefined;
  const summary = stats?.find((row) => row.internship_id === internshipId);
  const positionFilled = summary?.remaining_positions === 0;

  return <DashboardShell name={profile.full_name} role="Employer" activeHref="/employer/shortlists">
    <PageHeading title="Candidates" description="Review recommendations, manage your shortlist, and track invitations." action={<RefreshMatches />} />
    {notice && <Notice tone={notice.error ? "error" : "success"} className="mb-4">{notice.message}</Notice>}
    {loaded === null || entries === null ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900">Candidate recommendations or the shortlist couldn’t load. Refresh to try again.</p> :
    <>
      {options.size > 0 && <form method="get" className="panel mb-4 grid items-end gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,13rem)_auto]">
        <label className="field-label">Internship
          <select name="internship" defaultValue={internshipId ?? ""} className="field-control">
            {[...options].map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <label className="field-label">Sort candidates
          <select name="sort" defaultValue={sort} className="field-control">
            <option value="recommended">Recommended</option>
            <option value="highest">Highest match</option>
          </select>
        </label>
        <button className="button button-primary">Show candidates</button>
      </form>}
      {summary && <section className="panel mb-4 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-3"><h2 className="font-semibold">Recruitment for {summary.title}</h2>
          <StatusBadge value={positionFilled ? "Position filled" : summary.status} /></div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ["Total seats", summary.total_positions], ["Remaining seats", summary.remaining_positions],
            ["Eligible candidates", candidates === null ? "Unavailable" : matches.length], ["Private shortlist", summary.shortlist_count],
            ["Invitations sent", summary.sent_count], ["Confirmed acceptances", summary.accepted_count], ["Declined invitations", summary.declined_count],
          ].map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{value}</dd></div>)}
        </dl>
      </section>}
      {internshipId && <nav aria-label="Recruitment sections" className="mb-3 flex flex-wrap gap-2 text-sm">
        {matches.length > 0 && <a href="#candidate-recommendations" className="button button-quiet">Recommendations</a>}
        <a href="#private-shortlist" className="button button-quiet">Private shortlist</a>
      </nav>}
      {internshipId && <section id="private-shortlist" className="panel mb-6 scroll-mt-20 p-4 sm:p-5">
        <h2 className="text-base font-semibold">Private shortlist</h2>
        {shortlist.length ? <ul className="mt-3 divide-y divide-slate-100">
          {shortlist.map((entry) => {
            const match = scoreByCandidate.get(entry.candidate_code);
            return <li key={entry.candidate_code} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{candidateLabel(entry.candidate_code)}</span>
                  <StatusBadge value={entry.state === "pending" ? "Invited" : entry.state === "accepted" && !entry.confirmed ? "Earlier acceptance" : entry.state} />
                </div>
                {entry.state === "shortlisted" && <ShortlistForm internshipId={internshipId}
                  candidateCode={entry.candidate_code} mode="manage" sort={sort} canInvite={eligibleCodes.has(entry.candidate_code)} />}
                {(entry.state === "pending" || entry.state === "position_filled") && <ShortlistForm internshipId={internshipId}
                  candidateCode={entry.candidate_code} mode="withdraw" sort={sort} />}
              </div>
              {(entry.responded_at || entry.sent_at) && <p className="mt-2 text-sm text-slate-600">
                {entry.responded_at ? "Status updated" : "Invited"} {assessmentDate.format(new Date(entry.responded_at ?? entry.sent_at))}
              </p>}
              {(entry.contact_email || entry.contact_phone) && <p className="mt-2 break-words rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950">
                Contact shared · {[entry.contact_email, entry.contact_phone].filter(Boolean).join(" · ")}
              </p>}
              {opening && match && <EmployerEvidence opening={opening} match={match} />}
            </li>;
          })}
        </ul> : <p className="mt-2 text-sm text-muted">Saved candidates will appear here.</p>}
      </section>}
      {candidates === null ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900">Recommendations couldn’t load. You can still review the shortlist.</p> :
      !opening ? <EmptyState title={positionFilled ? "Position filled" : "No open published internship selected"} detail={positionFilled
        ? "All seats are confirmed. You can review saved candidates and responses above."
        : "Choose a published opening with remaining seats and an upcoming start date to see recommendations."} href="/employer/internships" action="My internships" /> :
      matches.length ? <section id="candidate-recommendations" className="scroll-mt-20">
        <h2 className="mb-2 text-lg font-semibold">Recommendations</h2>
        <p className="mb-3 text-sm text-slate-600">{sort === "recommended" && allocation === null
          ? "Balanced ordering is temporarily unavailable. Showing highest match."
          : "Balanced recommendations help more suitable students receive visibility while preserving eligibility and compatibility."}</p>
        <div className="panel divide-y divide-line">{matches.map(({ match }) =>
          <article key={match.studentId} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-semibold">{candidateLabel(match.studentId)}</h2>
              <MatchBadge score={match.reciprocalScore!} />
            </div>
            <p className="mt-3 text-sm">Employer suitability {percentage(match.employerScore!)} · Required skill coverage {match.skillCoverage === null ? "not applicable" : percentage(match.skillCoverage)}</p>
            <MatchSkills match={match} opening={opening} />
            <EmployerEvidence opening={opening} match={match} />
            {match.reasons.length > 0 && <details className="mt-3 text-sm"><summary className="min-h-9 font-semibold text-brand">Why this candidate matches</summary><MatchReasons reasons={match.reasons} /></details>}
            <div className="mt-4 border-t border-slate-100 pt-3">
              {stateByCandidate.has(match.studentId)
                ? <Link href="#private-shortlist" className="text-sm font-semibold text-emerald-900">View shortlist status →</Link>
                : <ShortlistForm internshipId={opening.id} candidateCode={match.studentId} mode="add" sort={sort} />}
            </div>
          </article>,
        )}</div>
      </section> : <EmptyState title="No eligible candidates yet" detail="Candidates appear here when their profiles meet the role’s requirements." />}
    </>}
    <Link href="/employer/internships" className="mt-5 inline-block text-sm font-semibold text-emerald-900">Back to My internships</Link>
  </DashboardShell>;
}

const strengthLabels = { correctness: "Conceptual accuracy", completion: "Task completion", reasoning: "Clear reasoning" };
const assessmentDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

function EmployerEvidence({ opening, match }: { opening: Opening; match: Match }) {
  if (!match.evidence.length) return null;
  const names = new Map(opening.skills.map(({ id, name }) => [id, name]));
  return <details className="mt-3 rounded-lg bg-surface-quiet px-3 py-2 text-sm">
    <summary className="min-h-8 font-semibold text-brand">Assessment evidence · {match.evidence.length} relevant {match.evidence.length === 1 ? "skill" : "skills"}</summary>
    {match.employerScore !== null && <p className="mt-2">Employer suitability {percentage(match.employerScore)}
      {match.evidenceBoost > 0 && ` · Evidence +${(match.evidenceBoost * 100).toFixed(2)} points`}</p>}
    <ul className="mt-2 divide-y divide-emerald-100">
      {match.evidence.map((item) => <li key={item.skillId} className="py-2">
        <strong>{names.get(item.skillId)} · {percentage(item.score)}</strong>
        <p>{item.type === "human_reviewed" ? "Human-reviewed" : "AI-assessed practical exercise"} · {assessmentDate.format(new Date(item.assessedAt))}</p>
        {item.strengths.length > 0 && <p>{item.strengths.map((key) => strengthLabels[key]).filter(Boolean).join(" · ")}</p>}
      </li>)}
    </ul>
    <p className="mt-1 text-xs">Use these results alongside your own candidate review.</p>
  </details>;
}

function candidateLabel(code: string) {
  return `Candidate ${code.slice(0, 12).toUpperCase()}`;
}

function ShortlistForm({ internshipId, candidateCode, mode, sort, canInvite }: {
  internshipId: string;
  candidateCode: string;
  mode: "add" | "manage" | "withdraw";
  sort: "highest" | "recommended";
  canInvite?: boolean;
}) {
  if (mode === "withdraw") return <ConfirmAction label="Withdraw invitation" title="Withdraw this invitation?" description="The student will see that the invitation was withdrawn in Applications / Offers.">
    <form action={updatePrivateShortlist}>
      <input type="hidden" name="internshipId" value={internshipId} /><input type="hidden" name="candidateCode" value={candidateCode} />
      <input type="hidden" name="sort" value={sort} />
      <ActionButton name="operation" value="withdraw" variant="danger" pendingLabel="Withdrawing…">Withdraw invitation</ActionButton>
    </form>
  </ConfirmAction>;
  return <form action={updatePrivateShortlist} className="flex flex-wrap items-center gap-2">
    <input type="hidden" name="internshipId" value={internshipId} />
    <input type="hidden" name="candidateCode" value={candidateCode} />
    <input type="hidden" name="sort" value={sort} />
    {mode === "add" ? <ActionButton name="operation" value="shortlist" variant="secondary" pendingLabel="Shortlisting…">Shortlist privately</ActionButton> : <>
      {canInvite ? <ActionButton name="operation" value="invite" pendingLabel="Sending…">Send invitation</ActionButton>
        : <span className="text-sm text-slate-500">Invitation unavailable</span>}
      <ActionButton name="operation" value="archive" variant="quiet" pendingLabel="Removing…">Remove</ActionButton>
    </>}
  </form>;
}
