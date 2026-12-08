import type { Component, Opening, StudentInput } from "./types.ts";
import { availabilityFit } from "./availability.ts";
import { monthlyPay, normalizeDistrict } from "./constraints.ts";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const average = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
const durationFit = (actual: number, desired: number) => clamp(1 - Math.abs(actual - desired) / desired);

function weighted(parts: [string, string, number, number | null][]) {
  const mass = parts.reduce((total, [, , weight, value]) => total + (value === null ? 0 : weight), 0);
  const components: Component[] = parts.flatMap(([key, label, base, value]) => {
    if (value === null || !mass) return [];
    const weight = base / mass;
    return [{ key, label, value: clamp(value), weight, contribution: weight * clamp(value) }];
  });
  return { score: mass ? clamp(components.reduce((total, part) => total + part.contribution, 0)) : null, components };
}

export function calculateScores(student: StudentInput, opening: Opening, monthlyOffered: number, skillCoverage: number | null, interest: number | null) {
  const p = student.preferences;
  const schedule: number[] = [];
  const availability = availabilityFit(student, opening).score;
  if (availability !== null) schedule.push(availability);
  if (p.preferredWeeks && opening.weeks) schedule.push(durationFit(opening.weeks, p.preferredWeeks));
  const windowHourPreference = student.availability.find((window) =>
    opening.start && opening.end && window.start <= opening.start && opening.end <= window.end &&
    (opening.hours ?? 0) <= window.maxHours && window.preferredHours !== null)?.preferredHours;
  const preferredHours = p.preferredHours ?? windowHourPreference;
  if (preferredHours && opening.hours) schedule.push(durationFit(opening.hours, preferredHours));
  if (p.requiredAcademicHours > 0 && opening.totalHours !== null) {
    schedule.push(clamp(opening.totalHours / p.requiredAcademicHours));
  }
  const target = p.targetPay && opening.weeks && opening.hours
    ? monthlyPay(p.targetPay, p.stipendBasis ?? "month", opening.weeks, opening.hours) : null;
  const location: number[] = [];
  if (p.acceptableModes.includes(opening.mode)) location.push(p.preferredModes.includes(opening.mode) ? 1 : 0.7);
  if (opening.mode !== "remote" && opening.district && p.preferredDistricts.length) {
    location.push(p.preferredDistricts.map(normalizeDistrict).includes(normalizeDistrict(opening.district)) ? 1 : 0.7);
  }
  const ppo = p.ppo === "preferred" ? (opening.ppo === "not_available" ? 0.3 : 1) : null;
  return {
    student: weighted([
      ["interest", "Career interests", 0.30, interest],
      ["schedule", "Schedule preference", 0.25, average(schedule)],
      ["pay", "Stipend preference", 0.20, target ? monthlyOffered / target : null],
      ["location", "Location and work mode", 0.15, average(location)],
      ["ppo", "PPO preference", 0.10, ppo],
    ]),
    employer: weighted([
      ["skills", "Required skill coverage", 0.40, skillCoverage],
      ["readiness", "Schedule fit", 0.20, availability],
      ["interest", "Role interests", 0.15, interest],
    ]),
  };
}

export function applyEvidenceBoost(base: number, coverage: number, coefficient = Number(process.env.MATCH_EVIDENCE_BOOST ?? "0.25")) {
  const weight = Number.isFinite(coefficient) ? clamp(coefficient) : 0.25;
  return clamp(base + weight * clamp(coverage) * (1 - base));
}

export function harmonicMean(student: number, employer: number) {
  const s = clamp(student);
  const e = clamp(employer);
  return s === e ? s : clamp(2 * s * e / (s + e));
}
