import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell, PageHeading } from "@/components/dashboard-shell";
import { MatchReasons, percentage } from "@/components/match-summary";
import { InternshipHeader, InternshipMeta } from "@/components/internship-card";
import { Notice } from "@/components/ui";
import { RefreshMatches } from "@/components/refresh-matches";
import { indiaToday, offeredMonthlyPay } from "@/features/matching/constraints";
import { evaluatePair, rankStudent } from "@/features/matching/matching";
import { loadMatchOpenings, loadMyMatchProfile } from "@/features/matching/server";
import type { Match, Opening } from "@/features/matching/types";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

type MatchQuery = Promise<{ opening?: string }>;
type Row = { opening: Opening; match: Match };
export default function Page({ searchParams }: { searchParams: MatchQuery }) {
  return <Suspense fallback={<p role="status" className="p-6">Calculating your matches…</p>}>
    <StudentMatches searchParams={searchParams} />
  </Suspense>;
}

async function StudentMatches({ searchParams }: { searchParams: MatchQuery }) {
  await io();
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("role,full_name,account_status").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "student") redirect(profile.role === "employer" ? "/employer/dashboard" : "/restricted");
  const query = await searchParams;
  const data = await Promise.all([loadMyMatchProfile(s), loadMatchOpenings(s)]).catch(() => null);
  const today = indiaToday();
  const rows = data?.[0] ? data[1].map((opening) => ({ opening, match: evaluatePair(data[0]!, opening, today) }))
    .filter(({ match }) => !match.blocked) : [];
  const eligible = rows.filter(({ match }) => match.eligibility === "eligible").sort((a, b) => rankStudent(a.match, b.match));
  const recommended = eligible.filter(({ match }) => match.relevant);
  const other = eligible.filter(({ match }) => !match.relevant);
  const incomplete = rows.filter(({ match }) => match.eligibility === "incomplete_profile");
  const near = rows.filter(({ match }) => match.eligibility === "ineligible" && match.relevant)
    .sort((a, b) => a.match.failed.length - b.match.failed.length || a.opening.id.localeCompare(b.opening.id));
  const readiness = new Set(rows.flatMap(({ match }) => match.missingProfile));
  const student = data?.[0];
  if (!student?.availability.length) readiness.add("Add availability dates to get a more accurate schedule score.");
  if (!student?.preferences.acceptableModes.length) readiness.add("Confirm which work modes you can accept.");
  if (!student?.interests.length) readiness.add("Choose career interests to improve recommendations.");

  return <DashboardShell name={profile.full_name} role="Student" activeHref="/student/matches">
    <PageHeading title="My matches" description="Internships ranked by your preferences and how well you meet their requirements." action={<RefreshMatches />} />
    {!data ? <Notice tone="error">Matches are unavailable. Refresh to try again.</Notice> : <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <p className="plain-metadata">{recommended.length} recommended · {other.length} other compatible{near.length > 0 && ` · ${near.length} near matches`}</p>
        <Link href="/student/opportunities" className="text-link inline-flex min-h-9 items-center">Browse all openings →</Link>
      </div>
      {readiness.size > 0 && <details className="panel mt-3 px-4 py-3 text-sm">
        <summary className="font-semibold">Improve your profile</summary>
        <MatchReasons reasons={[...readiness]} />
        <Link href="/student/onboarding" className="text-link mt-2 inline-flex min-h-9 items-center">Edit profile and preferences →</Link>
      </details>}
      <MatchGroup title="Recommended matches" rows={recommended} openingId={query.opening} empty="No relevant eligible openings yet. Add interests and skills or review the near misses." />
      <MatchGroup title="Other compatible opportunities" rows={other} openingId={query.opening} empty="No additional compatible opportunities right now." />
      {near.length > 0 && <MatchGroup title="Near matches" rows={near} openingId={query.opening} empty="" compact />}
      {incomplete.length > 0 && <MatchGroup title="Needs profile information" rows={incomplete} openingId={query.opening} empty="" compact />}
    </>}
  </DashboardShell>;
}

function MatchGroup({ title, rows, openingId, empty, compact = false }: { title: string; rows: Row[]; openingId?: string; empty: string; compact?: boolean }) {
  const cards = rows.length ? <div className="panel divide-y divide-line">{rows.map((row) =>
    <MatchCard key={row.opening.id} {...row} expanded={row.opening.id === openingId} />,
  )}</div> : <p className="panel p-4 text-sm text-muted">{empty}</p>;
  if (compact) return <details className="mt-5" open={rows.some(({ opening }) => opening.id === openingId) || undefined}>
    <summary className="min-h-10 font-semibold">{title} ({rows.length})</summary>{cards}
  </details>;
  return <section className="mt-6">
    <h2 className="mb-3 text-lg font-semibold">{title}</h2>
    {cards}
  </section>;
}

function MatchCard({ opening, match, expanded }: Row & { expanded: boolean }) {
  const pay = offeredMonthlyPay(opening);
  const eligible = match.eligibility === "eligible";
  return <article id={`opening-${opening.id}`} className="scroll-mt-20 p-4 sm:p-5">
    <InternshipHeader title={opening.title} employer={opening.employer} demo={opening.demo} score={match.reciprocalScore} />
    <InternshipMeta stipend={opening.paid && pay !== null ? `${money.format(pay / 100)} / month${opening.basis !== "month" ? " equivalent" : ""}` : "Unpaid"}
      duration={`${opening.weeks} weeks`} location={opening.city ?? opening.district ?? undefined}
      mode={opening.mode === "onsite" ? "On-site" : opening.mode} hours={`${opening.hours} hrs/week`} />
    {opening.skills.length > 0 && <p className="mt-2 text-sm text-muted">{opening.skills.slice(0, 4).map(({ name }) => name).join(" · ")}{opening.skills.length > 4 && ` · +${opening.skills.length - 4} more`}</p>}
    {!eligible && <MatchReasons reasons={[...match.failed, ...match.missingProfile]} />}
    <details open={expanded || undefined} className="mt-3 border-t border-line text-sm text-slate-700">
      <summary className="py-2.5 font-semibold text-brand">{eligible ? "Match details and skill gaps" : "Internship details"}</summary>
      <p className="text-sm text-muted">Starts {opening.start} · {opening.ppo === "not_available" ? "No PPO" : opening.ppo === "case_by_case" ? "Conditional PPO" : "PPO available"}</p>
      <p className="mt-2 whitespace-pre-line">{opening.description}</p>
      {opening.ppoConditions && <p className="mt-2">{opening.ppoConditions}</p>}
      <StudentMatchSkills match={match} opening={opening} />
      {eligible && match.reasons.length > 0 && <><h4 className="mt-4 text-sm font-semibold">Why this matches you</h4><MatchReasons reasons={match.reasons} /></>}
      {match.studentScore !== null && match.employerScore !== null && <>
        <p className="mt-3 font-medium">Student satisfaction {percentage(match.studentScore)} · Employer suitability {percentage(match.employerScore)}</p>
        <p className="mt-1">Weighted skill coverage {match.skillCoverage === null ? "not applicable" : percentage(match.skillCoverage)}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ScoreParts title="Your preferences" parts={match.studentComponents} />
          <ScoreParts title="Employer requirements" parts={match.employerComponents} />
        </div>
      </>}
    </details>
  </article>;
}

function StudentMatchSkills({ match, opening }: Row) {
  if (!opening.skills.length) return null;
  const relevant = new Map(match.evidence.map((item) => [item.skillId, item]));
  const contributing = opening.skills.filter(({ id }) => (relevant.get(id)?.score ?? 0) > 0).map(({ name }) => name);
  return <div className="mt-4 text-sm">
    <h4 className="font-semibold">Requested skills</h4>
    <ul className="mt-2 space-y-2">
      {opening.skills.map(({ id, name, required }) => {
        const evidence = relevant.get(id);
        const declared = match.matchedSkillIds.includes(id);
        return <li key={id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-medium text-slate-950">{name}{required && " · Required"}</span>
          <span className="text-slate-600">{declared ? "Self-declared" : "Not declared"}</span>
          {evidence ? <span className="text-xs font-semibold text-brand">
            {evidence.type === "human_reviewed" ? "Human-reviewed" : "AI-assessed"} · {percentage(evidence.score)}
          </span> : <Link href={`/student/skills?skill=${id}#assessment-skill`} className="text-link inline-flex min-h-9 items-center">Assess this skill →</Link>}
        </li>;
      })}
    </ul>
    {match.evidenceBoost > 0 && <p className="mt-3 rounded-lg bg-emerald-50 p-2 text-emerald-950">Your {contributing.join(", ")} assessment evidence contributed +{(match.evidenceBoost * 100).toFixed(2)} points to employer suitability.</p>}
  </div>;
}

function ScoreParts({ title, parts }: { title: string; parts: Match["studentComponents"] }) {
  return <div><h5 className="font-semibold">{title}</h5><dl className="mt-1 space-y-1">
    {parts.map((part) => <div key={part.key} className="flex justify-between gap-2"><dt>{part.label}</dt><dd>{percentage(part.value)} × {percentage(part.weight)}</dd></div>)}
  </dl></div>;
}
