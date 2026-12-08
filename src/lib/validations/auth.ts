import { z } from "zod";

// Public sign-up has no role field. The auth trigger assigns student by default;
// employer and administrator roles require a trusted server-side process.
export const signUpSchema = z.object({
  email: z.email().max(320),
  password: z.string().min(12).max(128),
  fullName: z.string().trim().min(1).max(160),
}).strict();
