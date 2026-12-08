import { checkConstraints } from "./constraints.ts";
import { explainMatch } from "./explanations.ts";
import { applyEvidenceBoost, calculateScores, harmonicMean } from "./scoring.ts";
import { MATCH_VERSION, type Match, type MatchEvidence, type Opening, type StudentInput } from "./types.ts";

export function evaluatePair(student: StudentInput, opening: Opening, today: string): Match {
  const uniqueSkills = new Map<string, Opening["skills"][number]>();
  for (const skill of opening.skills) {
    if (skill.required || !uniqueSkills.has(skill.id)) uniqueSkills.set(skill.id, skill);
  }
  const skills = [...uniqueSkills.values()];
  const bestEvidence = new Map<string, MatchEvidence>();
  for (const item of student.evidence ?? []) {
    if (!uniqueSkills.has(item.skillId) || !Number.isFinite(item.score) || item.score < 0 || item.score > 1) continue;
    const current = bestEvidence.get(item.skillId);
    if (!current || item.score > current.score) bestEvidence.set(item.skillId, item);
  }
  const evidence = [...bestEvidence.values()];
  const skillIds = new Set(student.skills);
  const matched = skills.filter((skill) => skillIds.has(skill.id));
  const requiredCount = skills.filter((skill) => skill.required).length;
  const matchedRequiredCount = matched.filter((skill) => skill.required).length;
  const coverage = requiredCount ? matchedRequiredCount / requiredCount : null;
  const interest = student.interests.length && opening.categories.length
    ? Number(opening.categories.some((category) => student.interests.includes(category))) : null;
  const gates = checkConstraints(student, opening, today);
  const result: Match = {
    studentId: student.id, internshipId: opening.id, termsVersionId: opening.versionId, algorithmVersion: MATCH_VERSION,
    eligibility: gates.failed.length ? "ineligible" : gates.missing.length ? "incomplete_profile" : "eligible",
    blocked: gates.blocked, relevant: interest === 1 || matched.length > 0,
    failed: gates.failed, missingProfile: gates.missing,
    matchedSkillIds: matched.map((skill) => skill.id),
    missingSkillIds: skills.filter((skill) => !skillIds.has(skill.id)).map((skill) => skill.id),
    skillCoverage: coverage, studentScore: null, employerScore: null, employerBaseScore: null, reciprocalScore: null,
    evidence, evidenceBoost: 0,
    studentComponents: [], employerComponents: [], reasons: [],
  };
  if (result.eligibility !== "eligible" || gates.pay === null) return result;
  const scores = calculateScores(student, opening, gates.pay, coverage, interest);
  if (scores.student.score === null || scores.employer.score === null) {
    return { ...result, eligibility: "incomplete_profile", missingProfile: ["Add a career interest or a matching preference to calculate a score."] };
  }
  const evidenceCoverage = skills.length ? evidence.reduce((sum, item) => sum + item.score, 0) / skills.length : 0;
  const employerScore = applyEvidenceBoost(scores.employer.score, evidenceCoverage);
  return {
    ...result, studentScore: scores.student.score, employerScore, employerBaseScore: scores.employer.score,
    evidenceBoost: employerScore - scores.employer.score,
    reciprocalScore: harmonicMean(scores.student.score, employerScore),
    studentComponents: scores.student.components, employerComponents: scores.employer.components,
    reasons: explainMatch(student, opening, matchedRequiredCount, requiredCount, interest),
  };
}

const descending = (a: number | null, b: number | null) => (b ?? -1) - (a ?? -1);
const stable = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
export function rankStudent(a: Match, b: Match) {
  return descending(a.reciprocalScore, b.reciprocalScore) || descending(a.studentScore, b.studentScore) || stable(a.internshipId, b.internshipId);
}
export function rankEmployer(a: Match, b: Match) {
  return descending(a.reciprocalScore, b.reciprocalScore) || descending(a.employerScore, b.employerScore) ||
    descending(a.skillCoverage, b.skillCoverage) || stable(a.studentId, b.studentId);
}
export function matchLabel(score: number) {
  return score >= 0.8 ? "Strong match" : score >= 0.6 ? "Good match" : "Potential match";
}
