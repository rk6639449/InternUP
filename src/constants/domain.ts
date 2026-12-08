export const USER_ROLES = [
  "student",
  "employer",
  "institution_admin",
  "platform_admin",
] as const;

export const ACCOUNT_STATUSES = ["active", "suspended", "deleted"] as const;
export const WORK_MODES = ["remote", "hybrid", "onsite"] as const;
export const PPO_PREFERENCES = ["required", "preferred", "indifferent"] as const;
export const EVIDENCE_LEVELS = ["declared", "demonstrated", "human_reviewed"] as const;
export const EMPLOYER_VERIFICATION_STATUSES = [
  "pending",
  "under_review",
  "verified",
  "rejected",
  "suspended",
] as const;

export const INTERNSHIP_STATUSES = [
  "draft",
  "pending_review",
  "published",
  "paused",
  "closed",
  "rejected",
] as const;
