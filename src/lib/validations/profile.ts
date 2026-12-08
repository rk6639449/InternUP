import { z } from "zod";

import { addDateRangeIssue, dateOnlySchema } from "./shared";

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(160).optional(),
  onboardingCompleted: z.boolean().optional(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
}).strict();

export const studentProfileInputSchema = z.object({
  universityId: z.uuid().nullable().optional(),
  collegeId: z.uuid().nullable().optional(),
  academicProgramId: z.uuid().nullable().optional(),
  academicYear: z.number().int().min(2).max(8),
  semester: z.number().int().min(1).max(16).nullable().optional(),
  homeDistrict: z.string().trim().max(100).nullable().optional(),
}).strict();

export const studentAvailabilityInputSchema = z.object({
  startsOn: dateOnlySchema,
  endsOnExclusive: dateOnlySchema,
  maxWeeklyHours: z.number().int().min(1).max(168),
  preferredWeeklyHours: z.number().int().min(1).max(168).nullable().optional(),
}).strict().superRefine((value, context) => {
  addDateRangeIssue(value.startsOn, value.endsOnExclusive, context);
  if (value.preferredWeeklyHours !== undefined && value.preferredWeeklyHours !== null
    && value.preferredWeeklyHours > value.maxWeeklyHours) {
    context.addIssue({ code: "custom", path: ["preferredWeeklyHours"], message: "Preferred hours cannot exceed the maximum" });
  }
});

export const studentPreferencesInputSchema = z.object({
  preferredWorkModes: z.array(z.enum(["remote", "hybrid", "onsite"])).max(3),
  acceptableWorkModes: z.array(z.enum(["remote", "hybrid", "onsite"])).min(1).max(3),
  preferredDistricts: z.array(z.string().trim().min(2).max(100)).max(30),
  minimumStipendPaise: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
  targetStipendPaise: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).nullable(),
  stipendBasis: z.enum(["month", "total", "hour"]).nullable(),
  ppoPreference: z.enum(["required", "preferred", "indifferent"]),
  preferredDurationWeeks: z.number().int().min(1).max(104).nullable(),
  preferredWeeklyHours: z.number().int().min(1).max(168).nullable(),
  maximumWeeklyHours: z.number().int().min(1).max(168),
  requiredAcademicHours: z.number().int().min(0).max(2000),
  nonNegotiableRequirements: z.record(z.string(), z.unknown()),
}).strict().superRefine((value, context) => {
  if (value.minimumStipendPaise !== null && value.targetStipendPaise !== null
    && value.targetStipendPaise < value.minimumStipendPaise) {
    context.addIssue({ code: "custom", path: ["targetStipendPaise"], message: "Target stipend cannot be below the minimum" });
  }
  if (value.preferredWeeklyHours !== null && value.preferredWeeklyHours > value.maximumWeeklyHours) {
    context.addIssue({ code: "custom", path: ["preferredWeeklyHours"], message: "Preferred hours cannot exceed the maximum" });
  }
});

export const studentSkillClaimsSchema = z.array(z.object({
  skillId: z.string().regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/),
  declaredLevel: z.enum(["beginner", "intermediate", "advanced"]),
}).strict()).max(100).superRefine((claims, context) => {
  const skillIds = claims.map((claim) => claim.skillId);
  if (new Set(skillIds).size !== skillIds.length) {
    context.addIssue({ code: "custom", path: [], message: "A skill may only be declared once" });
  }
});
