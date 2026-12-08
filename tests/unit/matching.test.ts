import { describe, expect, it } from "vitest";
import { evaluatePair, rankEmployer, rankStudent } from "@/features/matching/matching";
import { harmonicMean } from "@/features/matching/scoring";
import { allocateFairSpread, candidatePools, compareExposure } from "@/features/matching/fairspread";
import type { MatchEvidence, Opening, StudentInput } from "@/features/matching/types";

const today = "2027-01-01";
const student: StudentInput = {
  id: "candidate-a", interests: ["software"], skills: ["react"],
  availability: [{ start: "2027-01-01", end: "2027-02-12", maxHours: 25, preferredHours: null }],
  blackouts: [], commitments: [],
  preferences: {
    maxHours: 25, preferredWeeks: 6, preferredHours: null,
    minimumPay: 200_000, targetPay: 500_000, stipendBasis: "month",
    preferredModes: ["remote"], acceptableModes: ["remote"], preferredDistricts: [], requiredDistricts: ["Lucknow"],
    ppo: "preferred", requiredAcademicHours: 0,
  },
};
const opening: Opening = {
  id: "a", versionId: "v1", title: "Frontend Intern", description: "Build a supervised site.",
  employer: "Studio", demo: false, status: "published", employerActive: true, verified: true, positions: 1,
  start: today, end: "2027-02-12", weeks: 6, hours: 25, totalHours: 150,
  pay: 500_000, paid: true, basis: "month", mode: "remote", district: "Noida", city: "Noida", ppo: "case_by_case", ppoConditions: "Subject to hiring needs.",
  categories: ["software"],
  skills: [{ id: "react", name: "React", required: true }, { id: "css", name: "CSS", required: false }],
};
const score = (candidate: StudentInput = student, role: Opening = opening) => evaluatePair(candidate, role, today);

describe("fixed reciprocal matching", () => {
  it("scores distinct required skills and keeps students with partial or zero coverage eligible", () => {
    const role = { ...opening, skills: [
      ...opening.skills, opening.skills[0], { id: "typescript", name: "TypeScript", required: true },
    ] };
    const result = score({ ...student, skills: ["react", "react", "css"] }, role);
    expect(result.eligibility).toBe("eligible");
    expect(result.matchedSkillIds).toEqual(["react", "css"]);
    expect(result.missingSkillIds).toEqual(["typescript"]);
    expect(result.skillCoverage).toBe(0.5);
    expect(result.reasons).toContain("Matches 1 of 2 required skills.");
    const zero = score({ ...student, skills: ["React", "css"] }, role);
    const full = score({ ...student, skills: ["react", "typescript"] }, role);
    expect(zero).toMatchObject({ eligibility: "eligible", skillCoverage: 0, failed: [] });
    expect(full).toMatchObject({ eligibility: "eligible", skillCoverage: 1 });
    expect([zero, result, full].sort(rankEmployer)).toEqual([full, result, zero]);
  });

  it("omits required skill coverage when the opening only lists trainable skills", () => {
    const result = score(student, { ...opening, skills: opening.skills.filter((skill) => !skill.required) });
    expect(result).toMatchObject({ eligibility: "eligible", skillCoverage: null });
    expect(result.employerComponents.some(({ key }) => key === "skills")).toBe(false);
  });

  it("lowers scores for schedule mismatches without blocking eligible students", () => {
    const baseline = score();
    const mismatches = [
      score({ ...student, availability: [
        { ...student.availability[0], end: "2027-01-20" },
        { ...student.availability[0], start: "2027-01-21" },
      ] }),
      score(student, { ...opening, hours: 30, totalHours: 180 }),
      score({ ...student, commitments: [{ start: "2027-02-11", end: "2027-02-13" }] }),
    ];
    for (const match of mismatches) {
      expect(match.eligibility).toBe("eligible");
      expect(match.reciprocalScore).toBeLessThan(baseline.reciprocalScore!);
    }
    expect(score({ ...student, blackouts: [{ start: "2027-02-12", end: "2027-02-13" }] }).reciprocalScore).toBe(baseline.reciprocalScore);
    const unknown = score({ ...student, availability: [], preferences: { ...student.preferences, maxHours: null } });
    expect(unknown.eligibility).toBe("eligible");
    expect(unknown.employerComponents.some(({ key }) => key === "readiness")).toBe(false);
  });

  it("ignores legacy academic requirements and still checks stipend, work mode and required PPO", () => {
    const legacyRole = { ...opening, academicYears: [8], programIds: ["another-program"] };
    const firstYear = { ...student, academicYear: 1, programId: null };
    expect(score(firstYear, legacyRole).reciprocalScore).toBe(score().reciprocalScore);
    const result = score({ ...student, preferences: {
      ...student.preferences, requiredAcademicHours: 200, ppo: "required",
    } }, { ...opening, pay: 190_000, mode: "hybrid", district: "Lucknow", ppo: "not_available" });
    expect(result.failed).toHaveLength(3);
    expect(result.reciprocalScore).toBeNull();
  });

  it("separates missing information from failing a mandatory constraint", () => {
    const result = score({ ...student, availability: [],
      preferences: { ...student.preferences, acceptableModes: [] } });
    expect(result.eligibility).toBe("incomplete_profile");
    expect(result.missingProfile).toHaveLength(1);
    expect(result.failed).toEqual([]);
    expect(result.reciprocalScore).toBeNull();
  });

  it("keeps beginner-friendly unpaid roles eligible only when the stipend floor is explicitly zero", () => {
    const beginner = { ...student, skills: [], preferences: { ...student.preferences, minimumPay: 0 } };
    const unpaid = { ...opening, skills: [], paid: false, pay: 0, basis: null };
    const result = score(beginner, unpaid);
    expect(result.eligibility).toBe("eligible");
    expect(result.skillCoverage).toBeNull();
    expect(score({ ...beginner, preferences: { ...beginner.preferences, minimumPay: null } }, unpaid).eligibility).toBe("incomplete_profile");
  });

  it("renormalizes omitted evidence and unknown preferences, and bounds reciprocal scores", () => {
    const result = score({ ...student, skills: [] });
    expect(result.employerComponents.some(({ key }) => key === "evidence")).toBe(false);
    expect(result.employerScore).toBeCloseTo((0.2 + 0.15) / 0.75);
    expect(score({ ...student, preferences: { ...student.preferences, targetPay: null } }).studentComponents.map(({ key }) => key)).not.toContain("pay");
    expect(harmonicMean(0, 0)).toBe(0);
    for (const a of [0, 0.1, 0.5, 1]) for (const b of [0, 0.1, 0.5, 1]) {
      expect(harmonicMean(a, b)).toBeGreaterThanOrEqual(Math.min(a, b));
      expect(harmonicMean(a, b)).toBeLessThanOrEqual(Math.max(a, b));
    }
  });

  it("boosts the base score only for the best assessment per distinct requested skill", () => {
    const assessment = (skillId: string, grade: number): MatchEvidence => ({ skillId, score: grade, assessedAt: today, type: "ai_assessed", strengths: [] });
    const unclaimed = { ...student, skills: [] };
    const baseline = score(unclaimed);
    const result = score({ ...unclaimed, evidence: [assessment("react", 0.5), assessment("react", 0.8), assessment("python", 1)] },
      { ...opening, skills: [...opening.skills, opening.skills[0]] });
    const expected = baseline.employerScore! + 0.25 * (0.8 / 2) * (1 - baseline.employerScore!);
    expect(result.employerBaseScore).toBe(baseline.employerScore);
    expect(result.employerScore).toBeCloseTo(expected);
    expect(result.reciprocalScore).toBeCloseTo(harmonicMean(baseline.studentScore!, expected));
    expect(result.evidence).toEqual([assessment("react", 0.8)]);
    expect(score({ ...unclaimed, evidence: [assessment("python", 1)] }).reciprocalScore).toBe(baseline.reciprocalScore);
    expect(result).toMatchObject({ eligibility: "eligible", skillCoverage: 0 });
    const noRequirements = score({ ...student, evidence: [assessment("react", 1)] }, { ...opening, skills: [] });
    expect(noRequirements.evidenceBoost).toBe(0);
  });

  it("uses stable ties and recalculates when preferences or the versioned terms change", () => {
    expect([score(student, { ...opening, id: "b" }), score()].sort(rankStudent)[0].internshipId).toBe("a");
    expect([score({ ...student, id: "candidate-z" }), score()].sort(rankEmployer)[0].studentId).toBe("candidate-a");
    expect(score({ ...student, preferences: { ...student.preferences, preferredWeeks: 12 } }).reciprocalScore).toBeLessThan(score().reciprocalScore!);
    const changed = score(student, { ...opening, versionId: "v2", pay: 200_000 });
    expect(changed.termsVersionId).toBe("v2");
    expect(changed.reciprocalScore).toBeLessThan(score().reciprocalScore!);
  });

  it("blocks nonpublic, expired, unverified, invalid, and filled roles from recommendations", () => {
    for (const role of [
      { ...opening, status: "paused" }, { ...opening, verified: false },
      { ...opening, positions: 0 }, { ...opening, end: "2027-02-11" },
    ]) expect(score(student, role).blocked).toBe(true);
    expect(evaluatePair(student, opening, "2027-01-02").blocked).toBe(true);
  });
});

describe("FairSpread", () => {
  const pools = Array.from({ length: 6 }, (_, roleIndex) => ({
    openingId: `opening-${roleIndex}`,
    candidates: Array.from({ length: 12 }, (_, index) => ({
      identity: `student-${index}`,
      match: { ...score(), studentId: `candidate-${roleIndex}-${index}`, reciprocalScore: 0.91 - 0.003 * index },
    })),
  }));

  it("uses only prominent positions to spread visibility and preserves score objects", () => {
    const { highestMatch, fairSpread } = compareExposure(pools);
    expect(highestMatch).toMatchObject({ uniqueStudents: 5, positions: 30, maxExposure: 6 });
    expect(fairSpread).toMatchObject({ uniqueStudents: 12, positions: 30, maxExposure: 4 });
    for (const { openingId, candidates } of pools) {
      const sorted = allocateFairSpread(pools).get(openingId)!;
      expect(sorted).toHaveLength(candidates.length);
      for (const candidate of sorted) expect(candidate.match).toBe(candidates.find(({ identity }) => identity === candidate.identity)?.match);
    }
  });

  it("returns the same allocation on refresh and with reordered input pools", () => {
    const reverse = [...pools].reverse().map((pool) => ({ ...pool, candidates: [...pool.candidates].reverse() }));
    expect([...allocateFairSpread(reverse)]).toEqual([...allocateFairSpread(pools)]);
    expect([...allocateFairSpread(pools)]).toEqual([...allocateFairSpread(pools)]);
    expect(allocateFairSpread(pools, 0).get(pools[0].openingId)).toEqual(pools[0].candidates);
  });

  it("keeps eligible positions filled while ignoring ineligible candidates and closed, full, or expired openings", () => {
    const result = candidatePools([
      opening, { ...opening, id: "paused", status: "paused" }, { ...opening, id: "full", positions: 0 },
      { ...opening, id: "expired", start: "2026-11-20", end: today },
    ], [student, { ...student, id: "no-skills", skills: [] },
      { ...student, id: "ineligible", preferences: { ...student.preferences, acceptableModes: ["onsite"] } }], today);
    const rankings = allocateFairSpread(result);
    expect(rankings.get(opening.id)?.map(({ identity }) => identity)).toEqual([student.id, "no-skills"]);
    for (const id of ["paused", "full", "expired"]) expect(rankings.get(id)).toEqual([]);
  });

  it("caps the exposure penalty at six points and keeps candidates with high exposure in the pool", () => {
    const sparse = Array.from({ length: 8 }, (_, index) => ({
      openingId: `opening-${index}`,
      candidates: [
        { identity: "a", match: { ...score(), studentId: "a", reciprocalScore: 0.92 } },
        { identity: `new-${index}`, match: { ...score(), studentId: `new-${index}`, reciprocalScore: 0.85 } },
      ],
    }));
    const ranked = allocateFairSpread(sparse, 0.1);
    for (const pool of ranked.values()) expect(pool.map(({ identity }) => identity)[0]).toBe("a");
    for (const pool of ranked.values()) expect(pool).toHaveLength(2);
  });
});
