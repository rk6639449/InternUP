import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell, PageHeading } from "@/components/dashboard-shell";
import { MatchBadge, MatchReasons, percentage } from "@/components/match-summary";
import { RefreshMatches } from "@/components/refresh-matches";
import { indiaToday, offeredMonthlyPay } from "@/features/matching/constraints";
import { evaluatePair, rankStudent } from "@/features/matching/matching";
import { loadMatchOpenings, loadMyMatchProfile } from "@/features/matching/server";
import type { Match, Opening } from "@/features/matching/types";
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

  return <DashboardShell name={profile.full_name} role="Student" items={nav} activeHref="/student/matches">
    <PageHeading eyebrow="Student workspace" title="My matches" description="Ranked by how well the internship fits you and how well you match its requirements." action={<RefreshMatches />} />
    {!data ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-900">Matches are unavailable. Refresh to try again.</p> : <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Profile readiness</h2>
        <p className="mt-1 text-sm text-slate-700">{recommended.length} recommended · {other.length} other compatible · {near.length} near misses{incomplete.length > 0 ? ` · ${incomplete.length} need more information` : ""}</p>
        {readiness.size > 0 && <MatchReasons reasons={[...readiness]} />}
        <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-emerald-900">
          <Link href="/student/onboarding">Edit profile and preferences →</Link>
          <Link href="/student/opportunities">Browse all openings →</Link>
        </div>
      </section>
      <MatchGroup title="Recommended matches" rows={recommended} openingId={query.opening} empty="No relevant eligible openings yet. Add interests and skills or review the near misses." />
      <MatchGroup title="Other compatible opportunities" rows={other} openingId={query.opening} empty="No additional compatible opportunities right now." />
      <MatchGroup title="Near misses" rows={near} openingId={query.opening} empty="No relevant openings currently fail a mandatory requirement." />
      {incomplete.length > 0 && <MatchGroup title="Needs profile information" rows={incomplete} openingId={query.opening} empty="" />}
    </>}
  </DashboardShell>;
}

function MatchGroup({ title, rows, openingId, empty }: { title: string; rows: Row[]; openingId?: string; empty: string }) {
  return <section className="mt-8">
    <h2 className="mb-3 text-lg font-semibold">{title}</h2>
    {rows.length ? <div className="grid gap-4 xl:grid-cols-2">{rows.map((row) =>
      <MatchCard key={row.opening.id} {...row} expanded={row.opening.id === openingId} />,
    )}</div> : <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-600">{empty}</p>}
  </section>;
}

function MatchCard({ opening, match, expanded }: Row & { expanded: boolean }) {
  const pay = offeredMonthlyPay(opening);
  const eligible = match.eligibility === "eligible";
  return <article id={`opening-${opening.id}`} className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="text-lg font-semibold">{opening.title}</h3>
        <p className="text-sm text-slate-600">{opening.employer}{opening.demo && " · Hackathon demo"}</p>
      </div>
      {match.reciprocalScore !== null && <MatchBadge score={match.reciprocalScore} />}
    </div>
    <p className="mt-3 text-sm text-slate-700">
      {opening.paid && pay !== null ? `${money.format(pay / 100)} / month${opening.basis !== "month" ? " equivalent" : ""}` : "Unpaid"} · {opening.weeks} weeks · {opening.hours} hrs/week · {opening.mode === "onsite" ? "On-site" : opening.mode}
      {opening.city || opening.district ? ` · ${opening.city ?? opening.district}` : ""}
    </p>
    <p className="mt-1 text-sm text-slate-600">Starts {opening.start} · {opening.ppo === "not_available" ? "No PPO" : opening.ppo === "case_by_case" ? "Conditional PPO" : "PPO available"}</p>
    <StudentMatchSkills match={match} opening={opening} />
    {eligible ? <>
      <h4 className="mt-4 text-sm font-semibold">Why this matches you</h4>
      <MatchReasons reasons={match.reasons} />
    </> : <MatchReasons reasons={[...match.failed, ...match.missingProfile]} />}
    {!expanded && <Link prefetch={false} href={`/student/matches?opening=${opening.id}#opening-${opening.id}`} className="mt-4 inline-block text-sm font-semibold text-emerald-900">View details →</Link>}
    <details open={expanded || undefined} className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-700">
      <summary className="cursor-pointer font-semibold">{eligible ? "Details and score breakdown" : "Internship details"}</summary>
      <p className="mt-2 whitespace-pre-line">{opening.description}</p>
      {opening.ppoConditions && <p className="mt-2">{opening.ppoConditions}</p>}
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
          {evidence ? <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-950">
            {evidence.type === "human_reviewed" ? "Human-reviewed" : "AI-assessed"} · {percentage(evidence.score)}
          </span> : <>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">Assessment available</span>
            <Link href={`/student/skills?skill=${id}#assessment-skill`} className="font-semibold text-emerald-900">Prove this skill →</Link>
          </>}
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
