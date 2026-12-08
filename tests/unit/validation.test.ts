import { describe, expect, it } from "vitest";

import { signUpSchema } from "@/lib/validations/auth";
import { employerVerificationSubmissionSchema } from "@/lib/validations/employer";
import { assessmentSubmissionInputSchema, internshipTermsInputSchema } from "@/lib/validations/internship";
import {
  profileUpdateSchema,
  studentAvailabilityInputSchema,
  studentSkillClaimsSchema,
} from "@/lib/validations/profile";

const validTerms = {
  title: "Digital marketing assistant",
  description: "Support a small organization with a supervised marketing research internship.",
  learningObjectives: ["Prepare a short campaign report"],
  responsibilities: ["Review public campaign analytics"],
  workMode: "remote",
  eligibleAcademicYears: [2, 3],
  earliestStartDate: "2027-05-01",
  latestStartDate: "2027-06-01",
  minDurationWeeks: 4,
  preferredDurationWeeks: 6,
  maxDurationWeeks: 8,
  minWeeklyHours: 10,
  preferredWeeklyHours: 15,
  maxWeeklyHours: 20,
  minTotalHours: 40,
  maxTotalHours: 160,
  paidStatus: "paid",
  guaranteedStipendPaise: 300000,
  stipendBasis: "month",
  stipendFrequency: "monthly",
  ppo: "available",
  ppoConditions: "Based on completion and mentor review.",
  additionalTerms: {},
} as const;

describe("identity input validation", () => {
  it("does not accept a role in public sign-up", () => {
    expect(signUpSchema.safeParse({
      email: "student@example.test",
      password: "correct-horse-battery-staple",
      fullName: "Example Student",
      role: "platform_admin",
    }).success).toBe(false);
  });

  it("does not allow users to update role or account status", () => {
    expect(profileUpdateSchema.safeParse({ role: "platform_admin" }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ accountStatus: "active" }).success).toBe(false);
  });
});

describe("student input validation", () => {
  it("rejects empty or reversed availability windows", () => {
    expect(studentAvailabilityInputSchema.safeParse({
      startsOn: "2027-06-30",
      endsOnExclusive: "2027-06-30",
      maxWeeklyHours: 20,
    }).success).toBe(false);
    expect(studentAvailabilityInputSchema.safeParse({
      startsOn: "2027-06-30",
      endsOnExclusive: "2027-06-01",
      maxWeeklyHours: 20,
    }).success).toBe(false);
  });

  it("rejects invalid calendar dates and hours over the week", () => {
    expect(studentAvailabilityInputSchema.safeParse({
      startsOn: "2027-02-29",
      endsOnExclusive: "2027-03-10",
      maxWeeklyHours: 20,
    }).success).toBe(false);
    expect(studentAvailabilityInputSchema.safeParse({
      startsOn: "2027-05-01",
      endsOnExclusive: "2027-06-01",
      maxWeeklyHours: 169,
    }).success).toBe(false);
  });

  it("rejects duplicate canonical skill claims", () => {
    expect(studentSkillClaimsSchema.safeParse([
      { skillId: "excel.basic", declaredLevel: "beginner" },
      { skillId: "excel.basic", declaredLevel: "advanced" },
    ]).success).toBe(false);
  });
});

describe("employer and internship input validation", () => {
  it("does not accept employer verification status from the applicant", () => {
    expect(employerVerificationSubmissionSchema.safeParse({
      evidenceReferences: [],
      verificationStatus: "verified",
    }).success).toBe(false);
  });

  it("accepts structured paid terms with explicit PPO criteria", () => {
    expect(internshipTermsInputSchema.safeParse(validTerms).success).toBe(true);
  });

  it("rejects invalid duration, hours, stipend, and student fee fields", () => {
    expect(internshipTermsInputSchema.safeParse({
      ...validTerms,
      minDurationWeeks: 9,
      preferredDurationWeeks: 6,
    }).success).toBe(false);
    expect(internshipTermsInputSchema.safeParse({
      ...validTerms,
      minWeeklyHours: 25,
      maxWeeklyHours: 20,
    }).success).toBe(false);
    expect(internshipTermsInputSchema.safeParse({
      ...validTerms,
      guaranteedStipendPaise: -1,
    }).success).toBe(false);
    expect(internshipTermsInputSchema.safeParse({
      ...validTerms,
      studentChargesPaise: 49900,
    }).success).toBe(false);
  });

  it("rejects an unpaid opening with a stipend amount", () => {
    expect(internshipTermsInputSchema.safeParse({
      ...validTerms,
      paidStatus: "unpaid",
    }).success).toBe(false);
  });

  it("rejects evaluation fields from student submissions", () => {
    expect(assessmentSubmissionInputSchema.safeParse({
      taskVersionId: "00000000-0000-4000-8000-000000000001",
      answerText: "Synthetic answer",
      score: 1,
      evidenceLevel: "human_reviewed",
    }).success).toBe(false);
  });
});
