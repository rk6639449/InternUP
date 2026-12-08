import { optionIds, rubricKeys, rubricLimits, type Answers, type PracticalGrade, type Quiz } from "../../lib/validations/assessment.ts";

export function publicAssessment(quiz: Quiz) {
  return {
    title: quiz.title, instructions: quiz.instructions, estimatedMinutes: quiz.estimatedMinutes, language: quiz.language,
    questions: [
      ...[...quiz.mcq].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, prompt, maxMarks, options }) => ({
        id, prompt, maxMarks, type: "mcq" as const, options: optionIds.map((value) => ({ value, label: options[value] })),
      })),
      ...[...quiz.practical].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, prompt, maxMarks }) => ({
        id, prompt, maxMarks, type: "practical" as const,
      })),
    ],
  };
}

export type PublicAssessment = ReturnType<typeof publicAssessment>;

export function buildGrade(quiz: Quiz, answers: Answers, grades: PracticalGrade[]) {
  const mcq = [...quiz.mcq].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, maxMarks, correctOption }) => ({
    questionId: id, maxMarks, awardedMarks: correctOption === answers[id as keyof Answers] ? maxMarks : 0,
  }));
  const practical = [...quiz.practical].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, maxMarks }) => {
    const answer = answers[id as keyof Answers];
    const grade = grades.find(({ questionId }) => questionId === id);
    if (answer && !grade) throw new Error("Missing practical grade");
    return grade ? { ...grade, maxMarks, awardedMarks: Math.min(maxMarks, Math.max(0, grade.awardedMarks)),
      evidenceQuote: grade.evidenceQuote && answer?.includes(grade.evidenceQuote) ? grade.evidenceQuote : "" } : {
      questionId: id, maxMarks, awardedMarks: 0, rubricBreakdown: { correctness: 0, completion: 0, reasoning: 0 },
      evidenceQuote: "", strengths: [], improvementAreas: [], feedback: "No answer submitted.",
    };
  });
  const mcqScore = mcq.reduce((sum, grade) => sum + grade.awardedMarks, 0);
  const practicalScore = practical.reduce((sum, grade) => sum + grade.awardedMarks, 0);
  // Employer evidence uses these fixed rubric codes. Free text stays in the student's result.
  const rubricStrengths = rubricKeys.filter((key) => practical.some((grade) => grade.rubricBreakdown[key] >= rubricLimits[key] * 0.8));
  return { mcqScore, practicalScore, total: mcqScore + practicalScore, mcq, practical, rubricStrengths };
}

export type AssessmentGrade = ReturnType<typeof buildGrade>;
export const performanceLabel = (score: number) => score >= 80 ? "Strong demonstrated performance" : score >= 60 ? "Developing proficiency" : "Needs improvement";
