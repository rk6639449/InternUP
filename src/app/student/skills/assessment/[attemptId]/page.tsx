import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { DEMONSTRATED_SCORE, loadAssessment, requirePassportStudent } from "@/features/skill-passport/server";
import { performanceLabel, publicAssessment } from "@/features/skill-passport/grading";
import { addDemonstratedSkill, retryAssessmentEvaluation, saveAssessmentAction, startAssessmentAction } from "../../actions";
import { SubmitButton } from "../../submit-button";
import { PassportWorkspace, primaryButton, secondaryButton } from "../../workspace";
import { AssessmentForm } from "./assessment-form";

export const instant = false;
export const maxDuration = 90;

type PageProps = { params: Promise<{ attemptId: string }>; searchParams: Promise<{ skill?: string }> };
type Assessment = Awaited<ReturnType<typeof loadAssessment>>;
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export default function Page(props: PageProps) {
  return <Suspense fallback={<p role="status" className="p-6">Loading your assessment…</p>}><Attempt {...props} /></Suspense>;
}

async function Attempt({ params, searchParams }: PageProps) {
  await io();
  const [student, { attemptId }, query] = await Promise.all([requirePassportStudent(), params, searchParams]);
  const attempt = await loadAssessment(student, attemptId);
  const quiz = publicAssessment(attempt.quiz);
  return <PassportWorkspace name={student.profile.full_name} title={attempt.evaluation_status === "draft" ? quiz.title : `${attempt.skill.name} assessment`}
    description={`${attempt.skill.name} · Internship readiness · ${quiz.language === "hi" ? "Hindi" : "English"} · ${quiz.estimatedMinutes} minutes`}>
    <Link href="/student/skills" className="mb-4 inline-block text-sm font-semibold text-emerald-900">← Skill Passport</Link>
    {attempt.evaluation_status === "draft" ? <>
      <div className="mb-4 max-w-3xl space-y-2 rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-950">
        <p className="whitespace-pre-wrap">{quiz.instructions}</p>
        <p>Use fictional details in your answers. Gemini evaluates the practical responses.</p>
      </div>
      <AssessmentForm quiz={quiz} initial={attempt.answers} action={saveAssessmentAction.bind(null, attempt.id)} />
    </> : attempt.evaluation_status === "complete" && attempt.grading ? <Result attempt={attempt} added={query.skill} /> : <section className="max-w-3xl space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Answers submitted</h2>
      <p className="text-sm text-slate-700">{attempt.evaluation_status === "failed" ? "Gemini couldn’t finish evaluating this attempt. Your answers are saved. You can retry after a short wait."
        : attempt.evaluation_status === "evaluating" ? "Evaluation is running. Refresh in a moment to check the result. If it stalls, retry after 90 seconds."
          : "Your answers are saved. Start evaluation when you’re ready."}</p>
      <form action={retryAssessmentEvaluation}>
        <input type="hidden" name="attemptId" value={attempt.id} />
        <SubmitButton className={primaryButton} waiting="Evaluating…">{attempt.evaluation_status === "pending" ? "Evaluate answers" : "Retry evaluation"}</SubmitButton>
      </form>
    </section>}
  </PassportWorkspace>;
}

function Result({ attempt, added }: { attempt: Assessment; added?: string }) {
  const grade = attempt.grading!;
  const questions = publicAssessment(attempt.quiz).questions;
  const demonstrated = attempt.evidence?.review_status === "accepted" && (attempt.evidence.score ?? 0) * 100 >= DEMONSTRATED_SCORE;
  return <div className="max-w-3xl space-y-5">
    <section className="rounded-2xl bg-emerald-950 p-6 text-white">
      <h2 className="text-3xl font-semibold">{grade.total}/100</h2>
      <p className="mt-1 text-emerald-100">{performanceLabel(grade.total)}</p>
      <p className="mt-3 text-sm">Multiple choice {grade.mcqScore}/30 · Practical {grade.practicalScore}/70</p>
      <p className="mt-1 text-sm text-emerald-100">{attempt.evidence?.evidence_level === "human_reviewed" ? "Human-reviewed" : "AI-assessed"}
        {attempt.graded_at && ` · ${date.format(new Date(attempt.graded_at))}`}</p>
    </section>
    {added === "added" && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm">Added {attempt.skill.name} to your declared skills.</p>}
    {added === "error" && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm">Couldn’t add this skill. Try again.</p>}
    <section>
      <h2 className="mb-3 font-semibold">Question breakdown</h2>
      <div className="space-y-3">{questions.map(({ id, type, prompt }, index) => {
        const item = grade.practical.find(({ questionId }) => questionId === id);
        const marks = item ?? grade.mcq.find(({ questionId }) => questionId === id);
        if (!marks) return null;
        return <details key={id} className="rounded-xl border border-slate-200 bg-white p-4" open={type === "practical" || undefined}>
          <summary className="cursor-pointer text-sm font-semibold">Question {index + 1} · {type === "practical" ? "Practical" : "Multiple choice"} · {marks.awardedMarks}/{marks.maxMarks}</summary>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-800">{prompt}</p>
          {item && <div className="mt-3 space-y-2 text-sm text-slate-700">
            <p>Correctness {item.rubricBreakdown.correctness}/15 · Completion {item.rubricBreakdown.completion}/10 · Reasoning {item.rubricBreakdown.reasoning}/10</p>
            <p>{item.feedback}</p>
            {item.evidenceQuote && <blockquote className="rounded-md border-l-2 border-emerald-500 bg-emerald-50 px-3 py-2">“{item.evidenceQuote}”</blockquote>}
            {item.strengths.length > 0 && <p><strong>Strengths</strong> · {item.strengths.join(" · ")}</p>}
            {item.improvementAreas.length > 0 && <p><strong>Improve</strong> · {item.improvementAreas.join(" · ")}</p>}
          </div>}
        </details>;
      })}</div>
    </section>
    <div className="flex flex-wrap gap-2">
      <Link className={primaryButton} href="/student/matches">View updated matches</Link>
      <Link className={secondaryButton} href="/student/skills">View Skill Passport</Link>
      {demonstrated && !attempt.declared && <form action={addDemonstratedSkill}>
        <input type="hidden" name="attemptId" value={attempt.id} />
        <SubmitButton className={secondaryButton} waiting="Adding…">Add skill to profile</SubmitButton>
      </form>}
      <form action={startAssessmentAction}>
        <input type="hidden" name="skillId" value={attempt.skill.id} />
        <SubmitButton className={secondaryButton} waiting="Checking…">Retake assessment</SubmitButton>
      </form>
    </div>
  </div>;
}
