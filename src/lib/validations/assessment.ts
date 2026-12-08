import { z } from "zod";

export const skillIdSchema = z.string().max(120).regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/);
export const languageSchema = z.enum(["en", "hi"]);
export const optionIds = ["a", "b", "c", "d"] as const;
const option = z.enum(optionIds);
const text = (max: number, min = 1) => z.string().trim().min(min).max(max);

const mcq = z.strictObject({
  id: z.string().regex(/^q[1-3]$/), prompt: text(1100),
  options: z.strictObject({ a: text(260), b: text(260), c: text(260), d: text(260) }),
  correctOption: option, maxMarks: z.literal(10),
}).refine((question) => new Set(Object.values(question.options).map((value) => value.toLowerCase())).size === 4,
  "Answer options must be distinct");

const practical = z.strictObject({
  id: z.string().regex(/^q[45]$/), prompt: text(1600), maxMarks: z.literal(35),
  criteria: z.strictObject({ correctness: text(360), completion: text(360), reasoning: text(360) }),
  reference: text(950),
});

export const quizContentSchema = z.strictObject({
  title: text(120), instructions: text(900, 20), estimatedMinutes: z.number().int().min(10).max(15),
  mcq: z.array(mcq).length(3), practical: z.array(practical).length(2), totalMarks: z.literal(100),
}).refine(({ mcq, practical }) => new Set([...mcq, ...practical].map(({ id }) => id)).size === 5,
  "Question IDs must be unique");

const metadata = z.object({
  skillId: skillIdSchema, language: languageSchema, difficulty: z.literal("internship-readiness"),
  rubricVersion: z.literal("practical-v1"), generatedAt: z.iso.datetime(),
});

export const quizSchema = quizContentSchema.safeExtend(metadata.shape);

export const answersSchema = z.strictObject({
  q1: option.optional(), q2: option.optional(), q3: option.optional(),
  q4: text(2500, 0).optional(), q5: text(2500, 0).optional(),
});

export const rubricLimits = { correctness: 15, completion: 10, reasoning: 10 } as const;
export const rubricKeys = ["correctness", "completion", "reasoning"] as const;
export const practicalGradeSchema = z.strictObject({
  questionId: z.string().regex(/^q[45]$/), awardedMarks: z.number().int().min(0).max(35),
  rubricBreakdown: z.strictObject({
    correctness: z.number().int().min(0).max(rubricLimits.correctness),
    completion: z.number().int().min(0).max(rubricLimits.completion),
    reasoning: z.number().int().min(0).max(rubricLimits.reasoning),
  }),
  evidenceQuote: text(240, 0), strengths: z.array(text(220)).max(3),
  improvementAreas: z.array(text(220)).max(3), feedback: text(600),
}).refine((grade) => rubricKeys.reduce((sum, key) => sum + grade.rubricBreakdown[key], 0) === grade.awardedMarks,
  "Rubric marks must add up to the question score");

export const practicalResponseSchema = z.strictObject({ results: z.array(practicalGradeSchema).min(1).max(2) });

export type Language = z.infer<typeof languageSchema>;
export type Quiz = z.infer<typeof quizSchema>;
export type Answers = z.infer<typeof answersSchema>;
export type PracticalGrade = z.infer<typeof practicalGradeSchema>;
