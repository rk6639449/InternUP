"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { skillIdSchema } from "@/lib/validations/assessment";
import { declareDemonstratedSkill, evaluateAssessment, PASSPORT_PATH, requirePassportStudent, saveAssessmentAnswers, startAssessment } from "@/features/skill-passport/server";

export async function startAssessmentAction(form: FormData) {
  const student = await requirePassportStudent();
  const skillId = skillIdSchema.safeParse(form.get("skillId"));
  if (!skillId.success) redirect(`${PASSPORT_PATH}?assessment=invalid`);
  const result = await startAssessment(student, skillId.data).catch((error) => {
    console.error("Assessment start failed", { name: error.name, status: error.status });
    return { status: "unavailable" } as const;
  });
  if ("attemptId" in result) redirect(`${PASSPORT_PATH}/assessment/${result.attemptId}`);
  if ("status" in result) redirect(`${PASSPORT_PATH}?skill=${skillId.data}&assessment=${result.status}`);
  redirect(`${PASSPORT_PATH}?skill=${skillId.data}&assessment=preparing`);
}

export async function saveAssessmentAction(attemptId: string, _state: { error?: string; saved?: boolean }, form: FormData) {
  const student = await requirePassportStudent();
  const intent = z.enum(["save", "submit"]).safeParse(form.get("intent"));
  if (!intent.success) return { error: "Choose Save progress or Submit assessment." };
  let answers: unknown;
  try {
    const raw = form.get("answers");
    if (typeof raw !== "string" || raw.length > 16000) return { error: "Check your answer length and try again." };
    answers = JSON.parse(raw);
  } catch {
    return { error: "Check your answers and try again." };
  }
  const error = await saveAssessmentAnswers(student, attemptId, answers, intent.data === "submit");
  if (error) return { error };
  revalidatePath(PASSPORT_PATH);
  if (intent.data === "save") return { saved: true };
  await evaluateAssessment(student, attemptId).catch(() => false);
  refreshMatches();
  redirect(`${PASSPORT_PATH}/assessment/${attemptId}`);
}

export async function retryAssessmentEvaluation(form: FormData) {
  const student = await requirePassportStudent();
  const attemptId = z.uuid().safeParse(form.get("attemptId"));
  if (!attemptId.success) redirect(PASSPORT_PATH);
  await evaluateAssessment(student, attemptId.data);
  revalidatePath(PASSPORT_PATH);
  refreshMatches();
  redirect(`${PASSPORT_PATH}/assessment/${attemptId.data}`);
}

export async function addDemonstratedSkill(form: FormData) {
  const student = await requirePassportStudent();
  const attemptId = z.uuid().safeParse(form.get("attemptId"));
  if (!attemptId.success) redirect(PASSPORT_PATH);
  const added = await declareDemonstratedSkill(student, attemptId.data);
  revalidatePath(PASSPORT_PATH);
  refreshMatches();
  redirect(`${PASSPORT_PATH}/assessment/${attemptId.data}?skill=${added ? "added" : "error"}`);
}

function refreshMatches() {
  revalidatePath("/student/matches");
  revalidatePath("/employer/shortlists");
}
