import { z } from "zod";
import { addUniqueValuesIssue, dateOnlySchema, safePaiseSchema } from "./shared";

export const internshipTermsInputSchema = z.object({
  title: z.string().trim().min(3).max(160), description: z.string().trim().min(20).max(12000),
  learningObjectives: z.array(z.string().trim().min(3).max(500)).min(1).max(20),
  responsibilities: z.array(z.string().trim().min(3).max(500)).min(1).max(30),
  mentorName: z.string().trim().max(160).nullable().optional(), mentorRole: z.string().trim().max(160).nullable().optional(),
  workMode: z.enum(["remote", "hybrid", "onsite"]), district: z.string().trim().max(100).nullable().optional(), city: z.string().trim().max(100).nullable().optional(),
  eligibleAcademicYears: z.array(z.number().int().min(2).max(8)).min(1).max(7), joiningDate: dateOnlySchema,
  durationWeeks: z.number().int().min(1).max(104), hoursPerWeek: z.number().int().min(1).max(168),
  paidStatus: z.enum(["paid", "unpaid"]), guaranteedStipendPaise: safePaiseSchema,
  stipendBasis: z.enum(["month", "total", "hour"]).nullable(), stipendFrequency: z.enum(["weekly", "monthly", "one_time", "end_of_internship"]).nullable(),
  ppo: z.enum(["available", "not_available", "case_by_case"]), ppoConditions: z.string().trim().max(4000).nullable(), additionalTerms: z.record(z.string(), z.unknown()),
}).strict().superRefine((terms, context) => {
  addUniqueValuesIssue(terms.eligibleAcademicYears, context, ["eligibleAcademicYears"]);
  if (terms.paidStatus === "paid") {
    if (terms.guaranteedStipendPaise <= 0) context.addIssue({ code: "custom", path: ["guaranteedStipendPaise"], message: "Enter a stipend greater than zero" });
    if (!terms.stipendBasis) context.addIssue({ code: "custom", path: ["stipendBasis"], message: "Choose a stipend basis" });
    if (!terms.stipendFrequency) context.addIssue({ code: "custom", path: ["stipendFrequency"], message: "Choose when the stipend will be paid" });
  } else if (terms.guaranteedStipendPaise !== 0 || terms.stipendBasis !== null || terms.stipendFrequency !== null) {
    context.addIssue({ code: "custom", path: ["paidStatus"], message: "Unpaid internships must have zero stipend and no payment schedule" });
  }
  if (terms.ppo === "available" && !terms.ppoConditions?.trim()) context.addIssue({ code: "custom", path: ["ppoConditions"], message: "State the conditions for an available PPO" });
});

export const assessmentSubmissionInputSchema = z.object({ taskVersionId: z.uuid(), answerText: z.string().trim().min(1).max(30000) }).strict();
