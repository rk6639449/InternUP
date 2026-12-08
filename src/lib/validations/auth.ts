import { z } from "zod";

// Identity fields are validated here; the requested public role is validated
// separately and applied only through the trusted employer bootstrap RPC.
export const signUpSchema = z.object({
  email: z.email().max(320),
  password: z.string().min(12).max(128),
  fullName: z.string().trim().min(1).max(160),
}).strict();
