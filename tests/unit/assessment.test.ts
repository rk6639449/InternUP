import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGrade, publicAssessment } from "@/features/skill-passport/grading";
import { requestStructuredOutput } from "@/lib/ai/provider";
import { practicalGradeSchema, quizSchema } from "@/lib/validations/assessment";

const quiz = quizSchema.parse({
  skillId: "microsoft-excel", language: "en", difficulty: "internship-readiness", rubricVersion: "practical-v1",
  generatedAt: "2026-12-09T00:00:00Z", title: "Spreadsheet readiness", instructions: "Answer each question using the fictional data.",
  estimatedMinutes: 12, totalMarks: 100,
  mcq: ["q1", "q2", "q3"].map((id) => ({ id, prompt: "Which formula adds the cells?", maxMarks: 10, correctOption: "b",
    options: { a: "COUNT", b: "SUM", c: "MIN", d: "MAX" } })),
  practical: ["q4", "q5"].map((id) => ({ id, maxMarks: 35, prompt: "Explain how to calculate a total.", reference: "Private reference example",
    criteria: { correctness: "Correct function", completion: "Covers range", reasoning: "Explains result" } })),
});
const practicalGrade = practicalGradeSchema.parse({ questionId: "q4", awardedMarks: 25,
  rubricBreakdown: { correctness: 15, completion: 6, reasoning: 4 }, evidenceQuote: "SUM(B2:B4)",
  strengths: ["Correct function"], improvementAreas: ["Explain the range"], feedback: "Use the rows in the range." });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("practical assessments", () => {
  it("exposes five public questions with a fixed 30/70 split and no private grading fields", () => {
    const assessment = publicAssessment(quiz);
    expect(assessment.questions).toHaveLength(5);
    expect(assessment.questions.map(({ maxMarks }) => maxMarks)).toEqual([10, 10, 10, 35, 35]);
    expect(assessment.questions[0]).not.toHaveProperty("correctOption");
    expect(assessment.questions[3]).not.toHaveProperty("criteria");
    expect(JSON.stringify(assessment)).not.toContain("Private reference example");
  });

  it("rejects duplicate question IDs, invalid MCQ keys, and inconsistent or out-of-range rubric marks", () => {
    const [first, second] = quiz.mcq;
    expect(quizSchema.safeParse({ ...quiz, mcq: [first, second, first] }).success).toBe(false);
    expect(quizSchema.safeParse({ ...quiz, mcq: [{ ...first, correctOption: "e" }, ...quiz.mcq.slice(1)] }).success).toBe(false);
    expect(practicalGradeSchema.safeParse({ ...practicalGrade, awardedMarks: 36 }).success).toBe(false);
    expect(practicalGradeSchema.safeParse({ ...practicalGrade, awardedMarks: 26 }).success).toBe(false);
  });

  it("grades MCQs deterministically, zeros blank answers and saves only verifiable answer quotes", () => {
    const answers = { q1: "b" as const, q2: "a" as const, q4: "Use SUM(B2:B4) to total the three values." };
    const result = buildGrade(quiz, answers, [practicalGrade]);
    expect(result).toMatchObject({ total: 35, mcqScore: 10, practicalScore: 25, rubricStrengths: ["correctness"] });
    expect(result.practical.map(({ awardedMarks, evidenceQuote }) => ({ awardedMarks, evidenceQuote }))).toEqual([
      { awardedMarks: 25, evidenceQuote: "SUM(B2:B4)" }, { awardedMarks: 0, evidenceQuote: "" },
    ]);
    expect(buildGrade(quiz, answers, [{ ...practicalGrade, evidenceQuote: "fabricated" }]).practical[0].evidenceQuote).toBe("");
    expect(() => buildGrade(quiz, answers, [])).toThrow("Missing practical grade");
  });

  it("uses the supported Gemini model when a configured model is retired and reports the model that responded", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    vi.stubEnv("GEMINI_API_KEY", "synthetic-test-key");
    const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }));
    vi.stubGlobal("fetch", fetch);
    await expect(requestStructuredOutput({ name: "test", instructions: "Test", content: "Fictional example", schema: {} }))
      .resolves.toEqual({ output: { ok: true }, model: "gemini-3.5-flash-lite" });
    expect(fetch.mock.calls.map(([url]) => url.split("/models/").at(1))).toEqual([
      "gemini-2.5-flash:generateContent", "gemini-3.5-flash-lite:generateContent",
    ]);
  });
});
