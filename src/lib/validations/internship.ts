import { z } from "zod";

import { addDateRangeIssue, addUniqueValuesIssue, dateOnlySchema, safePaiseSchema } from "./shared";

const durationWeeks = z.number().int().min(1).max(104);
const weeklyHours = z.number().int().min(1).max(168);
const totalHours = z.number().int().min(1).max(20000);

export const internshipTermsInputSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(20).max(12000),
  learningObjectives: z.array(z.string().trim().min(3).max(500)).min(1).max(20),
  responsibilities: z.array(z.string().trim().min(3).max(500)).min(1).max(30),
  mentorName: z.string().trim().max(160).nullable().optional(),
  mentorRole: z.string().trim().max(160).nullable().optional(),
  workMode: z.enum(["remote", "hybrid", "onsite"]),
  district: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  eligibleAcademicYears: z.array(z.number().int().min(2).max(8)).min(1).max(7),
  earliestStartDate: dateOnlySchema,
  latestStartDate: dateOnlySchema,
  minDurationWeeks: durationWeeks,
  preferredDurationWeeks: durationWeeks,
  maxDurationWeeks: durationWeeks,
  minWeeklyHours: weeklyHours,
  preferredWeeklyHours: weeklyHours,
  maxWeeklyHours: weeklyHours,
  minTotalHours: totalHours,
  maxTotalHours: totalHours.nullable(),
  paidStatus: z.enum(["paid", "unpaid"]),
  guaranteedStipendPaise: safePaiseSchema,
  stipendBasis: z.enum(["month", "total", "hour"]).nullable(),
  stipendFrequency: z.enum(["weekly", "monthly", "one_time", "end_of_internship"]).nullable(),
  ppo: z.enum(["available", "not_available", "case_by_case"]),
  ppoConditions: z.string().trim().max(4000).nullable(),
  additionalTerms: z.record(z.string(), z.unknown()),
}).strict().superRefine((terms, context) => {
  addDateRangeIssue(terms.earliestStartDate, terms.latestStartDate, context, ["latestStartDate"]);
  addUniqueValuesIssue(terms.eligibleAcademicYears, context, ["eligibleAcademicYears"]);

  if (!(terms.minDurationWeeks <= terms.preferredDurationWeeks
    && terms.preferredDurationWeeks <= terms.maxDurationWeeks)) {
    context.addIssue({ code: "custom", path: ["preferredDurationWeeks"], message: "Duration must satisfy minimum ≤ preferred ≤ maximum" });
  }
  if (!(terms.minWeeklyHours <= terms.preferredWeeklyHours
    && terms.preferredWeeklyHours <= terms.maxWeeklyHours)) {
    context.addIssue({ code: "custom", path: ["preferredWeeklyHours"], message: "Weekly hours must satisfy minimum ≤ preferred ≤ maximum" });
  }
  if (terms.maxTotalHours !== null && terms.maxTotalHours < terms.minTotalHours) {
    context.addIssue({ code: "custom", path: ["maxTotalHours"], message: "Maximum total hours cannot be below the minimum" });
  }
  if (terms.paidStatus === "paid") {
    if (terms.guaranteedStipendPaise <= 0 || !terms.stipendBasis || !terms.stipendFrequency) {
      context.addIssue({ code: "custom", path: ["guaranteedStipendPaise"], message: "Paid internships need a positive guaranteed stipend and payment schedule" });
    }
  } else if (terms.guaranteedStipendPaise !== 0 || terms.stipendBasis !== null || terms.stipendFrequency !== null) {
    context.addIssue({ code: "custom", path: ["paidStatus"], message: "Unpaid internships must have zero stipend and no payment schedule" });
  }
  if (terms.ppo === "available" && !terms.ppoConditions?.trim()) {
    context.addIssue({ code: "custom", path: ["ppoConditions"], message: "State the conditions for an available PPO" });
  }
});

export const assessmentSubmissionInputSchema = z.object({
  taskVersionId: z.uuid(),
  answerText: z.string().trim().min(1).max(30000),
}).strict();
