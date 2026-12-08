import { z } from "zod";

export const employerProfileInputSchema = z.object({
  organizationName: z.string().trim().min(2).max(200),
  organizationType: z.enum(["company", "startup", "msme", "nonprofit", "public_sector"]),
  industry: z.string().trim().min(2).max(100),
  description: z.string().trim().max(5000).nullable().optional(),
  district: z.string().trim().max(100).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  websiteUrl: z.url().max(2048).refine((value) => /^https?:\/\//.test(value)).nullable().optional(),
}).strict();

export const employerVerificationSubmissionSchema = z.object({
  gstin: z.string().regex(/^[0-9A-Z]{15}$/).nullable().optional(),
  udyamRegistration: z.string().trim().max(32).nullable().optional(),
  evidenceReferences: z.array(z.string().trim().min(1).max(500)).max(10),
}).strict();
