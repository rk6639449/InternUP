"use client";

import { useActionState, useState } from "react";
import type { PublicAssessment } from "@/features/skill-passport/grading";
import type { Answers } from "@/lib/validations/assessment";

type FormState = { error?: string; saved?: boolean };

export function AssessmentForm({ quiz, initial, action }: {
  quiz: PublicAssessment; initial: Answers; action: (state: FormState, form: FormData) => Promise<FormState>;
}) {
  const [answers, setAnswers] = useState(initial);
  const [index, setIndex] = useState(0);
  const [state, submit, busy] = useActionState(action, {});
  const question = quiz.questions[index];
  const answered = quiz.questions.filter(({ id }) => Boolean(answers[id as keyof Answers]?.trim())).length;
  const key = question?.id as keyof Answers | undefined;
  const primary = "rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50";
  const secondary = "rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-50";

  return <form action={submit} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
    <input type="hidden" name="answers" value={JSON.stringify(answers)} />
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
      <p>{question ? `Question ${index + 1} of ${quiz.questions.length}` : "Review your answers"}</p>
      <p>{answered} of {quiz.questions.length} answered</p>
    </div>
    <progress className="h-2 w-full accent-emerald-800" aria-label="Questions answered" value={answered} max={quiz.questions.length} />
    {question && key ? <fieldset key={question.id} disabled={busy} className="space-y-3">
      <legend className="mb-3 text-base font-semibold leading-7 text-slate-950"><span className="whitespace-pre-wrap">{question.prompt}</span> <span className="text-sm font-normal text-slate-500">({question.maxMarks} marks)</span></legend>
      {question.type === "mcq" ? <div className="grid gap-2">{question.options.map(({ value, label }) => <label key={value}
        className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 text-sm leading-6 has-checked:border-emerald-700 has-checked:bg-emerald-50">
        <input type="radio" name={key} value={value} checked={answers[key] === value} className="mt-1.5 accent-emerald-900"
          onChange={() => setAnswers({ ...answers, [key]: value })} />
        <span className="whitespace-pre-wrap">{label}</span>
      </label>)}</div> : <label className="grid gap-2 text-sm font-medium">
        Your answer
        <textarea maxLength={2500} rows={7} value={answers[key] ?? ""} onChange={(event) => setAnswers({ ...answers, [key]: event.target.value })}
          className="w-full rounded-xl border border-slate-300 p-3 font-normal" />
        <span className="text-right text-xs font-normal text-slate-500">{answers[key]?.length ?? 0}/2500</span>
      </label>}
    </fieldset> : <div className="space-y-2 text-sm text-slate-700">
      <p>Submitted answers are locked. Answer at least one practical question to submit for evaluation.</p>
      <ul className="space-y-1">{quiz.questions.map(({ id, type }, questionIndex) => <li key={id}>
        <button type="button" onClick={() => setIndex(questionIndex)} disabled={busy} className="text-emerald-900 underline underline-offset-4">
          Question {questionIndex + 1} · {type === "mcq" ? "Multiple choice" : "Practical"} · {answers[id as keyof Answers]?.trim() ? "Answered" : "Skipped"}
        </button>
      </li>)}</ul>
    </div>}
    {busy && <p role="status" className="text-sm text-slate-600">Saving your answers. Evaluation may take a moment after submission.</p>}
    {!busy && state.error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{state.error}</p>}
    {!busy && state.saved && <p role="status" className="text-sm text-emerald-900">Progress saved. You can return to this attempt from your Skill Passport.</p>}
    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
      <button type="button" className={secondary} disabled={index === 0 || busy} onClick={() => setIndex(index - 1)}>Previous</button>
      <button type="submit" name="intent" value="save" className={secondary} disabled={busy}>Save progress</button>
      {question ? <button key="next" type="button" className={primary} disabled={busy} onClick={() => setIndex(index + 1)}>{index === quiz.questions.length - 1 ? "Review answers" : "Next question"}</button>
        : <button key="submit" type="submit" name="intent" value="submit" className={primary} disabled={busy}>Submit assessment</button>}
    </div>
  </form>;
}
