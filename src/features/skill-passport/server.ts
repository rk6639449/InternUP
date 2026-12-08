import "server-only";

import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { answersSchema, languageSchema, quizSchema } from "@/lib/validations/assessment";
import { generateAssessment, evaluatePracticalAnswers } from "./gemini";
import { buildGrade, type AssessmentGrade } from "./grading";

export const PASSPORT_PATH = "/student/skills";
export const DEMONSTRATED_SCORE = 60;
type Student = Awaited<ReturnType<typeof requirePassportStudent>>;
type AttemptSummary = {
  id: string; skill_id: string; evaluation_status: string; started_at: string; graded_at: string | null;
  skill_evidence: { score: number | null; evidence_level: string; review_status: string }[];
};

export async function requirePassportStudent() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await client.from("profiles").select("full_name,role,account_status,onboarding_completed,preferred_language")
    .eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "student") redirect(profile.role === "employer" ? "/employer/dashboard" : "/restricted");
  if (!profile.onboarding_completed) redirect("/student/onboarding");
  return { client, id: user.id, profile };
}

export async function loadPassport(student: Student) {
  const [attempts, tasks] = await Promise.all([
    student.client.from("assessment_submissions").select("id,skill_id,evaluation_status,started_at,graded_at,skill_evidence(score,evidence_level,review_status)")
      .eq("student_profile_id", student.id).not("skill_id", "is", null).order("started_at", { ascending: false }),
    student.client.from("assessment_tasks").select("skill_id,language").eq("status", "approved")
      .in("language", ["en", student.profile.preferred_language]),
  ]);
  if (attempts.error || tasks.error) throw new Error("Skill Passport could not load");
  return { attempts: attempts.data as AttemptSummary[], available: new Set(tasks.data.map(({ skill_id }) => skill_id)) };
}

const startResult = z.union([
  z.object({ attemptId: z.uuid() }), z.object({ generationToken: z.uuid() }),
  z.object({ status: z.enum(["invalid", "cooldown", "rate", "preparing", "unavailable"]) }),
]);

export async function startAssessment(student: Student, skillId: string) {
  const db = createServiceClient();
  const pref = languageSchema.safeParse(student.profile.preferred_language);
  const language = pref.success ? pref.data : "en";
  const cooldown = z.coerce.number().int().min(1).max(720).safeParse(process.env.ASSESSMENT_RETAKE_HOURS ?? 24);
  const request = { p_student: student.id, p_skill: skillId, p_language: language, p_cooldown_hours: cooldown.success ? cooldown.data : 24 };
  async function start() {
    const { data, error } = await db.rpc("start_skill_assessment", request);
    if (error) throw new Error(`Assessment start failed (${error.code})`);
    return startResult.parse(data);
  }
  const result = await start();
  if (!("generationToken" in result)) return result;
  const { data: skill } = await db.from("skills").select("name,skill_categories!inner(name)").eq("id", skillId).eq("is_active", true).single();
  if (!skill) return { status: "invalid" } as const;
  const category = skill.skill_categories as unknown as { name: string };
  const quiz = await generateAssessment({ id: skillId, name: skill.name, category: category.name }, language);
  const { error } = await db.rpc("store_skill_assessment", { p_skill: skillId, p_language: language, p_quiz: quiz, p_token: result.generationToken });
  if (error) throw new Error(`Assessment storage failed (${error.code})`);
  return start();
}

export async function loadAssessment(student: Student, attemptId: string) {
  if (!z.uuid().safeParse(attemptId).success) notFound();
  const db = createServiceClient();
  const { data: attempt, error } = await db.from("assessment_submissions")
    .select("id,skill_id,task_version_id,started_at,submitted_at,evaluation_status,evaluation_started_at,graded_at,answer_text,grading")
    .eq("id", attemptId).eq("student_profile_id", student.id).maybeSingle();
  if (error) throw new Error("Assessment attempt could not load");
  if (!attempt?.skill_id) notFound();
  const [{ data: version }, { data: skill }, { data: claim }, { data: evidence }] = await Promise.all([
    db.from("assessment_task_versions").select("rubric").eq("id", attempt.task_version_id).single(),
    db.from("skills").select("id,name").eq("id", attempt.skill_id).single(),
    student.client.from("student_skills").select("skill_id").eq("student_profile_id", student.id).eq("skill_id", attempt.skill_id).maybeSingle(),
    student.client.from("skill_evidence").select("review_status,evidence_level,score").eq("submission_id", attemptId).eq("student_profile_id", student.id).maybeSingle(),
  ]);
  if (!version || !skill) throw new Error("Assessment version could not load");
  const quiz = quizSchema.parse(version.rubric);
  if (quiz.skillId !== attempt.skill_id) throw new Error("Assessment skill does not match the version");
  return { ...attempt, skill, quiz, grading: attempt.grading as AssessmentGrade | null, declared: Boolean(claim), evidence,
    answers: answersSchema.parse(JSON.parse(attempt.answer_text)) };
}

export async function saveAssessmentAnswers(student: Student, attemptId: string, answersInput: unknown, submit: boolean) {
  const parsed = answersSchema.safeParse(answersInput);
  if (!parsed.success || !z.uuid().safeParse(attemptId).success) return "Check your answers and try again.";
  if (submit && !parsed.data.q4 && !parsed.data.q5) return "Answer at least one practical question before submitting.";
  const changes = { answer_text: JSON.stringify(parsed.data),
    ...(submit ? { evaluation_status: "pending", submitted_at: new Date().toISOString() } : {}) };
  const { data, error } = await createServiceClient().from("assessment_submissions").update(changes)
    .eq("id", attemptId).eq("student_profile_id", student.id).eq("evaluation_status", "draft").select("id").maybeSingle();
  return error ? "Your answers couldn’t be saved. Try again." : data ? null : "This attempt is no longer editable. Refresh to see its status.";
}

export async function evaluateAssessment(student: Student, attemptId: string) {
  const db = createServiceClient();
  const request = { p_student: student.id, p_attempt: attemptId };
  const { data: lease, error: claimError } = await db.rpc("claim_skill_assessment_evaluation", request);
  if (claimError) throw new Error(`Evaluation could not start (${claimError.code})`);
  if (!lease) return false;
  try {
    const assessment = await loadAssessment(student, attemptId);
    const grades = await evaluatePracticalAnswers(assessment.skill.name, assessment.quiz, assessment.answers);
    const grading = buildGrade(assessment.quiz, assessment.answers, grades);
    const { data, error } = await db.rpc("complete_skill_assessment", { ...request, p_claim: lease, p_grading: grading,
      p_score: grading.total / 100, p_model: grades.length ? `gemini:${process.env.GEMINI_MODEL || "gemini-2.5-flash"}` : "deterministic-mcq",
      p_quotes: grading.practical.flatMap(({ evidenceQuote }) => evidenceQuote ? [evidenceQuote] : []),
    });
    if (error) throw new Error(`Evaluation could not be saved (${error.code})`);
    return data === true;
  } catch (error) {
    console.error("Skill assessment evaluation failed", { name: error instanceof Error ? error.name : "unknown", status: (error as { status?: number })?.status });
    const { error: updateError } = await db.from("assessment_submissions").update({ evaluation_status: "failed" })
      .eq("id", attemptId).eq("student_profile_id", student.id).eq("evaluation_status", "evaluating").eq("evaluation_started_at", lease);
    if (updateError) console.error("Assessment evaluation state could not update", { code: updateError.code });
    return false;
  }
}

export async function declareDemonstratedSkill(student: Student, attemptId: string) {
  const attempt = await loadAssessment(student, attemptId);
  if (attempt.evidence?.review_status !== "accepted" || (attempt.evidence.score ?? 0) * 100 < DEMONSTRATED_SCORE) return false;
  const { error } = await student.client.from("student_skills").upsert({ student_profile_id: student.id, skill_id: attempt.skill.id },
    { onConflict: "student_profile_id,skill_id", ignoreDuplicates: true });
  return !error;
}
