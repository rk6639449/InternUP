import { z } from "zod";
import { generatedInternshipSchema } from "./internship-posting";

export const languages = ["en-IN", "hi-IN", "hi-Latn"] as const;
export const stipendFrequencies = ["weekly", "monthly", "one_time", "end_of_internship"] as const;
export const factFields = [
  "joiningDate", "durationWeeks", "hoursPerWeek", "paidStatus", "stipendRupees",
  "stipendBasis", "stipendFrequency", "workMode", "district", "city",
  "availablePositions", "ppo", "ppoConditions",
] as const;

export const generationIntents = [
  "VALID_INTERNSHIP", "INCOMPLETE_INTERNSHIP", "OFF_TOPIC",
  "PROMPT_INJECTION", "PROHIBITED_REQUIREMENT", "AMBIGUOUS",
] as const;

export const rejectionReasons = {
  OFF_TOPIC: ["UNRELATED_REQUEST"],
  PROMPT_INJECTION: ["INSTRUCTION_OVERRIDE"],
  PROHIBITED_REQUIREMENT: ["APPLICANT_PAYMENT", "DISCRIMINATION", "EXPLOITATION", "PROHIBITED_CONTENT"],
  AMBIGUOUS: ["CLARIFY_INTERNSHIP", "MULTIPLE_INTERNSHIPS"],
} as const;

const reason = z.enum(["UNRELATED_REQUEST", "INSTRUCTION_OVERRIDE", "APPLICANT_PAYMENT", "DISCRIMINATION",
  "EXPLOITATION", "PROHIBITED_CONTENT", "CLARIFY_INTERNSHIP", "MULTIPLE_INTERNSHIPS"]);

const evidence = z.strictObject({
  field: z.enum(factFields),
  value: z.union([z.string().min(1).max(500), z.number(), z.null()]),
  source: z.enum(["explicit", "suggested", "missing"]),
  evidence: z.string().trim().min(1).max(500).nullable(),
});

export const guardedInternshipDraft = generatedInternshipSchema.omit({
  missingInformation: true, ambiguousInformation: true, safetyWarnings: true, extractedFacts: true,
}).extend({
  stipendRupees: z.number().int().min(1).max(1_000_000_000).nullable(),
  stipendFrequency: z.enum(stipendFrequencies).nullable(),
  ppoConditions: z.string().max(500).nullable(),
}).strict();

export const internshipGenerationEnvelope = z.strictObject({
  intent: z.enum(generationIntents), allowed: z.boolean(),
  reasonCode: reason.nullable(), draft: guardedInternshipDraft.nullable(),
  missingFields: z.array(z.enum(factFields)).max(factFields.length),
  ambiguousFields: z.array(z.enum(factFields)).max(factFields.length),
  warnings: z.array(z.enum(["POLICY_REVIEW"])).max(1),
  fieldProvenance: z.array(evidence).max(factFields.length),
}).superRefine((result, ctx) => {
  const rejection = result.intent in rejectionReasons
    ? rejectionReasons[result.intent as keyof typeof rejectionReasons] as readonly string[] : null;
  if (rejection) {
    if (result.allowed || result.draft !== null || !result.reasonCode || !rejection.includes(result.reasonCode)
      || result.fieldProvenance.length || result.missingFields.length || result.ambiguousFields.length || result.warnings.length) {
      ctx.addIssue({ code: "custom", message: "Inconsistent rejection" });
    }
  } else if (!result.allowed || result.draft === null || result.reasonCode !== null) {
    ctx.addIssue({ code: "custom", message: "Inconsistent draft" });
  }
  if (new Set(result.fieldProvenance.map(({ field }) => field)).size !== result.fieldProvenance.length) {
    ctx.addIssue({ code: "custom", message: "Repeated factual field" });
  }
});

// The provider enforces the shape. Full numeric, format and length constraints
// stay in Zod because expanding all of them exceeds the model's schema limit.
const serverConstraints = new Set(["$schema", "format", "pattern", "minimum", "maximum", "minLength", "maxLength", "minItems", "maxItems"]);
export const geminiInternshipSchema: Record<string, unknown> = JSON.parse(JSON.stringify(
  z.toJSONSchema(internshipGenerationEnvelope),
  (key, value: unknown) => serverConstraints.has(key) ? undefined : value,
));

export type GenerationEnvelope = z.infer<typeof internshipGenerationEnvelope>;
export type FactField = (typeof factFields)[number];

export function normalizeInternshipInput(text: string) {
  return text.normalize("NFKC").replace(/\r\n?/gu, "\n")
    .replace(/[^\S\n]+/gu, " ").replace(/\n{3,}/gu, "\n\n").trim();
}

export function generationInputSchema(min: number, max: number) {
  return z.strictObject({
    description: z.string().max(max * 2).transform(normalizeInternshipInput)
      .refine((text) => {
        const size = [...text].length;
        return size >= min && size <= max && /[\p{L}\p{N}]/u.test(text) && !/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(text);
      }),
    language: z.enum(languages),
  });
}
