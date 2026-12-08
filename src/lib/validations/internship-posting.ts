import { z } from "zod";

const optionalLine = z.string().trim().max(500).optional().default("");
const maybeInteger = (max: number) => z.preprocess((value) => value === "" || value === null ? undefined : Number(value), z.number().int().min(1).max(max).optional());
const maybePositions = z.preprocess((value) => value === "" || value === null ? undefined : Number(value), z.number().int().min(1).max(100).optional());
const maybeSafeMoney = z.preprocess((value) => value === "" || value === null ? undefined : Number(value), z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional());
const list = (max: number) => z.string().optional().default("").transform((value) => value.split(/[\r\n,]+/).map((item) => item.trim()).filter(Boolean).slice(0, max));
const selection = (item: z.ZodType<string, string>, max: number) => z.string().max(12000).default("")
  .transform((value) => [...new Set(value.split(",").map((id) => id.trim()).filter(Boolean))])
  .pipe(z.array(item).max(max));
const canonicalSkillId = z.string().max(120).regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/);

export const internshipDraftFormSchema = z.object({
  internshipId: z.string().uuid().optional().or(z.literal("")), confirmTerms: z.string().optional().default("false"),
  aiDraft: z.boolean().default(false),
  title: z.string().trim().max(160).optional().default(""), description: z.string().trim().max(12000).optional().default(""),
  responsibilities: list(30), learningObjectives: list(20),
  skillCategoryIds: selection(z.uuid(), 100), requiredSkills: selection(canonicalSkillId, 100),
  trainableSkills: selection(canonicalSkillId, 100),
  pakkaWarnings: list(20), pakkaAmbiguities: list(20), pakkaMissing: list(20),
  workMode: z.enum(["remote", "hybrid", "onsite"]).optional(), district: optionalLine, city: optionalLine,
  joiningDate: z.string().optional().default(""), durationWeeks: maybeInteger(104), hoursPerWeek: maybeInteger(168),
  paidStatus: z.enum(["paid", "unpaid"]).optional(), stipendRupees: maybeSafeMoney,
  stipendBasis: z.enum(["month", "total", "hour"]).optional(),
  stipendFrequency: z.enum(["weekly", "monthly", "one_time", "end_of_internship"]).optional(),
  ppo: z.enum(["available", "not_available", "case_by_case"]).optional(), ppoConditions: optionalLine,
  industry: optionalLine, additionalNotes: z.string().trim().max(4000).optional().default(""), availablePositions: maybePositions,
  shortlistQuota: z.preprocess((value) => Number(value ?? 10), z.number().int().min(1).max(500)),
}).strict();

export const generatedInternshipSchema = z.object({
  title: z.string().max(160).nullable(), description: z.string().max(12000).nullable(),
  responsibilities: z.array(z.string().min(3).max(500)).max(30), availablePositions: z.number().int().min(1).max(100).nullable(),
  learningObjectives: z.array(z.string().min(3).max(500)).max(20),
  statedSkillNames: z.array(z.string().max(120)).max(30),
  suggestedSkillNames: z.array(z.string().max(120)).max(30),
  suggestedCategoryNames: z.array(z.string().max(100)).max(10),
  industry: z.string().max(100).nullable(), workMode: z.enum(["remote", "hybrid", "onsite"]).nullable(), district: z.string().max(100).nullable(), city: z.string().max(100).nullable(),
  joiningDate: z.iso.date().nullable(), durationWeeks: z.number().int().min(1).max(104).nullable(), hoursPerWeek: z.number().int().min(1).max(168).nullable(),
  paidStatus: z.enum(["paid", "unpaid"]).nullable(), stipendRupees: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(), stipendBasis: z.enum(["month", "total", "hour"]).nullable(),
  ppo: z.enum(["available", "not_available", "case_by_case"]).nullable(),
  ppoConditions: z.string().max(4000).nullable(),
  missingInformation: z.array(z.string().max(300)).max(30), ambiguousInformation: z.array(z.string().max(300)).max(30), safetyWarnings: z.array(z.string().max(500)).max(30),
  extractedFacts: z.array(z.string().max(300)).max(30), suggestedLearningObjectives: z.array(z.string().min(3).max(500)).max(20),
}).strict();

export type InternshipDraftForm = z.infer<typeof internshipDraftFormSchema>;
