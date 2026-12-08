export type PakkaFinding = { severity: "block" | "review" | "notice"; code: string; message: string };

const feePatterns = [
  /\b(registration|application|processing|security|refundable|training|placement|joining)\s+(fee|fees|deposit|charge)\b/i,
  /\b(pay|payment|deposit)\s+(to|for)\s+(secure|confirm|reserve|join|training)\b/i,
  /\b(fee deni hogi|fee dena hoga|paisa(?:\s+|-)?jama|paise?\s+dekar|security deposit dena)\b/i,
  /(पंजीकरण शुल्क|रजिस्ट्रेशन फीस|सुरक्षा जमा|ट्रेनिंग फीस|पहले पैसे जमा|जॉइन करने के लिए पैसे|इंटर्नशिप पाने के लिए फीस)/i,
];
const clearNoFee = /\b(no|without|zero|free of charge|does not require)\b.{0,45}\b(fee|fees|deposit|charge)\b|\b(fee|fees|deposit|charge)\b.{0,35}\b(not required|waived|free)\b|कोई\s*(फीस|शुल्क|जमा)\s*नहीं|बिना\s*(फीस|शुल्क)|निःशुल्क|निशुल्क/i;

export function validatePakkaTerms(input: {
  description: string;
  responsibilities: string[];
  additionalTerms?: Record<string, unknown>;
  paidStatus?: string;
  stipendPaise?: number;
  durationWeeks?: number;
  hoursPerWeek?: number;
  joiningDate?: string;
  ppo?: string;
  ppoConditions?: string;
}) {
  const fullText = [input.description, ...input.responsibilities, JSON.stringify(input.additionalTerms ?? {})].join("\n");
  const findings: PakkaFinding[] = [];
  if (!clearNoFee.test(fullText) && feePatterns.some((pattern) => pattern.test(fullText))) {
    findings.push({ severity: "block", code: "student_fee", message: "This text appears to require an applicant fee or deposit. Remove the charge before publishing." });
  }
  if (input.paidStatus === "unpaid") findings.push({ severity: "notice", code: "unpaid", message: "This is explicitly marked as unpaid." });
  if (input.paidStatus === "paid" && (!input.stipendPaise || input.stipendPaise <= 0)) {
    findings.push({ severity: "block", code: "missing_stipend", message: "Paid roles need a positive guaranteed stipend." });
  }
  if (input.hoursPerWeek !== undefined && (input.hoursPerWeek < 1 || input.hoursPerWeek > 168)) findings.push({ severity: "block", code: "weekly_hours", message: "Weekly hours must be between 1 and 168." });
  if (/\b\d+(?:\.\d+)?\s*(?:hours?|hrs?)\s*(?:per|a|each)\s*day\b|\b\d+(?:\.\d+)?\s*(?:hours?|hrs?)\s*daily\b|दिन\s*(?:में|के)\s*\d+\s*घंटे/i.test(fullText)
    && !/\b(?:\d+|one|two|three|four|five|six|seven)\s*(?:working\s+)?days?\s*(?:per|a|each)?\s*week\b|\b\d+\s*days?\s*weekly\b/i.test(fullText)) {
    findings.push({ severity: "review", code: "daily_hours_unclear", message: "Daily hours were stated without working days per week. Confirm the weekly schedule before publishing." });
  }
  if (!input.joiningDate) findings.push({ severity: "block", code: "dates", message: "Provide the fixed joining date." });
  if (input.ppo === "available" && !input.ppoConditions?.trim()) findings.push({ severity: "review", code: "ppo_unclear", message: "Explain the conditions for the promised PPO." });
  if (/\b(ppo|pre[- ]?placement offer|permanent job|full[- ]?time job)\b/i.test(fullText) && input.ppo === "case_by_case" && !input.ppoConditions?.trim()) {
    findings.push({ severity: "review", code: "ppo_ambiguous", message: "Clarify what a PPO depends on; avoid implying a guaranteed job." });
  }
  if (!input.durationWeeks) findings.push({ severity: "block", code: "duration_missing", message: "Confirm the internship duration in weeks before publishing." });
  return findings;
}
