import type {
  ACCOUNT_STATUSES,
  EMPLOYER_VERIFICATION_STATUSES,
  EVIDENCE_LEVELS,
  INTERNSHIP_STATUSES,
  PPO_PREFERENCES,
  USER_ROLES,
  WORK_MODES,
} from "@/constants/domain";

export type UserRole = (typeof USER_ROLES)[number];
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export type WorkMode = (typeof WORK_MODES)[number];
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];
export type EmployerVerificationStatus = (typeof EMPLOYER_VERIFICATION_STATUSES)[number];
export type InternshipStatus = (typeof INTERNSHIP_STATUSES)[number];
export type PpoPreference = (typeof PPO_PREFERENCES)[number];
export type DateOnly = `${number}-${number}-${number}`;

export interface StudentProfile {
  profileId: string;
  universityId: string | null;
  collegeId: string | null;
  academicProgramId: string | null;
  academicYear: number;
  semester: number | null;
  homeDistrict: string | null;
  enrollmentStatus: "unverified" | "pending" | "verified" | "rejected";
  visibilityEnabled: boolean;
}

export interface StudentAvailability {
  id: string;
  startsOn: DateOnly;
  endsOnExclusive: DateOnly;
  maxWeeklyHours: number;
  preferredWeeklyHours: number | null;
}

export interface StudentPreferences {
  preferredWorkModes: WorkMode[];
  acceptableWorkModes: WorkMode[];
  preferredDistricts: string[];
  minimumStipendPaise: number | null;
  targetStipendPaise: number | null;
  stipendBasis: "month" | "total" | "hour" | null;
  ppoPreference: PpoPreference;
  preferredDurationWeeks: number | null;
  preferredWeeklyHours: number | null;
  maximumWeeklyHours: number;
  requiredAcademicHours: number;
  nonNegotiableRequirements: Record<string, unknown>;
}

export interface EmployerProfile {
  id: string;
  organizationName: string;
  organizationType: "company" | "startup" | "msme" | "nonprofit" | "public_sector";
  industry: string;
  description: string | null;
  district: string | null;
  city: string | null;
  verificationStatus: EmployerVerificationStatus;
}

export interface InternshipTerms {
  id: string;
  internshipId: string;
  versionNumber: number;
  title: string;
  workMode: WorkMode;
  earliestStartDate: DateOnly;
  latestStartDate: DateOnly;
  minDurationWeeks: number;
  preferredDurationWeeks: number;
  maxDurationWeeks: number;
  minWeeklyHours: number;
  preferredWeeklyHours: number;
  maxWeeklyHours: number;
  minTotalHours: number;
  paidStatus: "paid" | "unpaid";
  guaranteedStipendPaise: number;
}

export interface Internship {
  id: string;
  employerProfileId: string;
  status: InternshipStatus;
  availablePositions: number;
  shortlistQuota: number;
  currentTermsVersionId: string | null;
}

export interface Skill {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
}

export interface SkillEvidence {
  id: string;
  skillId: string;
  evidenceLevel: Exclude<EvidenceLevel, "declared">;
  reviewStatus: "pending_review" | "accepted" | "rejected";
  score: number | null;
  confidence: number | null;
  assessedAt: string | null;
  expiresAt: string | null;
}

export interface MatchResult {
  id: string;
  internshipId: string;
  internshipTermsVersionId: string;
  studentSatisfactionScore: number;
  employerSuitabilityScore: number;
  reciprocalScore: number;
  eligible: boolean;
  failedMandatoryConstraints: string[];
  algorithmVersion: string;
  calculatedAt: string;
  isCurrent: boolean;
}

export interface FlexMatchProposal {
  id: string;
  matchResultId: string;
  internshipId: string;
  proposedStartDate: DateOnly;
  proposedEndDateExclusive: DateOnly;
  proposedDurationWeeks: number;
  proposedWeeklyHours: number;
  proposedTotalHours: number;
  studentApprovedAt: string | null;
  employerApprovedAt: string | null;
  status: "pending_student" | "pending_employer" | "approved" | "rejected" | "expired" | "withdrawn";
  expiresAt: string;
}

export interface ShortlistEntry {
  id: string;
  internshipId: string;
  pseudonymousCode: string;
  position: number;
  status: "considering" | "invited" | "archived";
  exposedAt: string | null;
}

export interface InternshipOffer {
  id: string;
  internshipId: string;
  internshipTermsVersionId: string;
  status: "pending" | "accepted" | "rejected" | "expired" | "withdrawn";
  expiresAt: string;
  acceptedAt: string | null;
}
