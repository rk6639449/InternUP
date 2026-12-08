import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { saveStudentTaxonomyAction } from "@/app/actions";
import { StudentTaxonomyFields } from "@/components/student-taxonomy-fields";
import { DEMONSTRATED_SCORE, loadPassport, requirePassportStudent } from "@/features/skill-passport/server";
import { loadStudentTaxonomy } from "@/lib/skills/server";
import { startAssessmentAction } from "./actions";
import { SubmitButton } from "./submit-button";
import { PassportWorkspace, primaryButton, secondaryButton } from "./workspace";

export const instant = false;
export const maxDuration = 90;

type Query = Promise<{ skill?: string; assessment?: string; taxonomy?: string }>;
type Attempts = Awaited<ReturnType<typeof loadPassport>>["attempts"];
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const notices: Record<string, string> = {
  invalid: "That skill assessment is unavailable.", cooldown: "Your latest result is still within the reassessment cooldown.",
  rate: "You’ve reached the hourly assessment limit. Try again later.", preparing: "An assessment is being prepared. Try again shortly.",
  unavailable: "This assessment couldn’t be prepared. Try again shortly or choose a ready assessment.",
};

export default function Page({ searchParams }: { searchParams: Query }) {
  return <Suspense fallback={<p role="status" className="p-6">Loading your Skill Passport…</p>}><Passport searchParams={searchParams} /></Suspense>;
}

async function Passport({ searchParams }: { searchParams: Query }) {
  await io();
  const student = await requirePassportStudent();
  const [query, selection, passport] = await Promise.all([
    searchParams, loadStudentTaxonomy(student.client, student.id), loadPassport(student).catch(() => null),
  ]);
  const notice = query.assessment && Object.hasOwn(notices, query.assessment) ? notices[query.assessment] : undefined;
  const declared = new Set(selection?.skillIds);
  const bySkill = new Map<string, Attempts>();
  const assessed = new Set<string>();
  const demonstrated = new Set<string>();
  for (const attempt of passport?.attempts ?? []) {
    const attempts = bySkill.get(attempt.skill_id) ?? [];
    attempts.push(attempt);
    bySkill.set(attempt.skill_id, attempts);
    const score = attempt.skill_evidence.find(({ review_status }) => review_status === "accepted")?.score;
    if (attempt.evaluation_status === "complete") assessed.add(attempt.skill_id);
    if (typeof score === "number" && Math.round(score * 100) >= DEMONSTRATED_SCORE) demonstrated.add(attempt.skill_id);
  }
  const skills = selection?.catalog.skills ?? [];
  const selected = skills.find(({ id }) => id === query.skill);
  const categories = selection?.catalog.categories ?? [];
  const pending = passport?.attempts.filter(({ evaluation_status }) => ["pending", "evaluating", "failed"].includes(evaluation_status)).length ?? 0;
  const metrics = [["Declared skills", declared.size], ["Assessed skills", assessed.size], ["Demonstrated skills", demonstrated.size],
    ["Pending evaluations", pending], ["Ready assessments", passport?.available.size ?? 0]] as const;

  return <PassportWorkspace name={student.profile.full_name} title="Skill Passport" description="Optional practical assessments help you show what you can do and can improve matches for relevant internships.">
    {notice && <p role="status" className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">{notice}</p>}
    {passport && selection ? <>
      <dl className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {metrics.map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-sm text-slate-600">{label}</dt><dd className="mt-1 text-2xl font-semibold text-emerald-950">{value}</dd>
        </div>)}
      </dl>
      {selected && <section id="assessment-skill" className="mb-6 max-w-xl scroll-mt-20">
        <SkillCard id={selected.id} name={selected.name} category={categories.find(({ id }) => id === selected.category_id)?.name ?? ""}
          declared={declared.has(selected.id)} available={passport.available.has(selected.id)} attempts={bySkill.get(selected.id) ?? []} />
      </section>}
      <section className="mb-7">
        <h2 className="mb-3 text-lg font-semibold">Skills and assessments</h2>
        <div className="space-y-3">{categories.map((category) => {
          const inCategory = skills.filter((skill) => skill.category_id === category.id && (declared.has(skill.id)
            || bySkill.has(skill.id) || passport.available.has(skill.id) || selection.categoryIds.includes(category.id)));
          return inCategory.length > 0 && <details key={category.id} open={inCategory.some(({ id }) => declared.has(id) || bySkill.has(id)) || undefined}
            className="rounded-xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer font-semibold">{category.name}</summary>
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{inCategory.map((skill) => <SkillCard key={skill.id} id={skill.id}
              name={skill.name} category={category.name} declared={declared.has(skill.id)} available={passport.available.has(skill.id)} attempts={bySkill.get(skill.id) ?? []} />)}</div>
          </details>;
        })}</div>
        <Link href="/student/matches" className="mt-4 inline-block text-sm font-semibold text-emerald-900">Explore skills requested in My Matches →</Link>
      </section>
      <section className="mb-7 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Recent assessment activity</h2>
        {passport.attempts.length ? <ul className="mt-3 divide-y divide-slate-100">
          {passport.attempts.slice(0, 8).map((attempt) => <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <div>{skills.find(({ id }) => id === attempt.skill_id)?.name ?? attempt.skill_id}<span className="text-slate-600"> · {date.format(new Date(attempt.graded_at ?? attempt.started_at))}</span></div>
            <Link href={`/student/skills/assessment/${attempt.id}`} className="font-semibold text-emerald-900">{attempt.evaluation_status === "draft" ? "Resume" : "View attempt"}</Link>
          </li>)}
        </ul> : <p className="mt-2 text-sm text-slate-600">Your saved and completed assessments will appear here.</p>}
      </section>
    </> : <p role="alert" className="mb-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-900">Skill Passport couldn’t load. Refresh to try again.</p>}
    <details open={query.taxonomy ? true : undefined} className="rounded-xl border border-slate-200 bg-white p-5">
      <summary className="cursor-pointer font-semibold">Edit declared skills and career interests</summary>
      <form action={saveStudentTaxonomyAction} className="mt-4 space-y-4">
        {query.taxonomy === "saved" && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm">Career interests and skills saved.</p>}
        {query.taxonomy === "error" && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm">Couldn’t save. Reload the catalog and try again.</p>}
        <StudentTaxonomyFields initial={selection} />
        <SubmitButton className={primaryButton} waiting="Saving…">Save interests and skills</SubmitButton>
      </form>
    </details>
    <p className="mt-4 text-sm text-slate-600">Assessment scores describe performance on a Kasauti exercise. They do not confer professional certification.</p>
  </PassportWorkspace>;
}

function SkillCard({ id, name, category, declared, available, attempts }: {
  id: string; name: string; category: string; declared: boolean; available: boolean; attempts: Attempts;
}) {
  const latest = attempts[0];
  const graded = attempts.find(({ evaluation_status }) => evaluation_status === "complete");
  const evidence = graded?.skill_evidence.find(({ review_status }) => review_status === "accepted");
  const score = typeof evidence?.score === "number" ? Math.round(evidence.score * 100) : null;
  let status = declared ? "Self-declared" : "Not declared";
  if (latest?.evaluation_status === "draft") status = "Assessment in progress";
  else if (latest?.evaluation_status === "complete") status = evidence?.evidence_level === "human_reviewed" ? "Human-reviewed"
    : score !== null && score < DEMONSTRATED_SCORE ? "Assessment needs improvement" : "AI-assessed";
  else if (latest) status = "Evaluation pending";
  return <article className="flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4">
    <h3 className="font-semibold text-slate-950">{name}</h3>
    <p className="text-xs text-slate-600">{category}</p>
    <span className="mt-2 rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-950">{status}</span>
    <p className="mt-2 text-sm text-slate-600">{score !== null && graded?.graded_at ? `${score}/100 · ${date.format(new Date(graded.graded_at))}`
      : latest ? date.format(new Date(latest.started_at)) : available ? "Assessment ready" : "Prepared on request"}</p>
    {latest ? <Link className={`${secondaryButton} mt-3`} href={`/student/skills/assessment/${latest.id}`}>
      {latest.evaluation_status === "draft" ? "Resume assessment" : latest.evaluation_status === "complete" ? "View result" : "View evaluation"}
    </Link> : <form action={startAssessmentAction} className="mt-3">
      <input type="hidden" name="skillId" value={id} />
      <SubmitButton className={secondaryButton} waiting={available ? "Starting…" : "Preparing…"}>Start assessment</SubmitButton>
    </form>}
  </article>;
}
