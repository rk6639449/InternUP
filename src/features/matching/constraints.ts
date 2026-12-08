import type { MoneyBasis, Opening, StudentInput } from "./types.ts";

export function indiaToday(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" }).format(now);
}

export function monthlyPay(amount: number, basis: MoneyBasis, weeks: number, hours: number) {
  if (basis === "month") return amount;
  // Use the fixed schedule to compare annualized monthly equivalents in paise.
  return basis === "hour" ? Math.floor(amount * hours * 52 / 12) : Math.floor(amount * 52 / (weeks * 12));
}

export function offeredMonthlyPay(opening: Opening): number | null {
  if (!opening.paid) return opening.pay === 0 ? 0 : null;
  if (!opening.basis || !opening.weeks || !opening.hours || opening.pay <= 0) return null;
  return monthlyPay(opening.pay, opening.basis, opening.weeks, opening.hours);
}

export const normalizeDistrict = (value: string) => value.normalize("NFKC").trim().toLowerCase();

export function checkConstraints(student: StudentInput, opening: Opening, today: string) {
  const failed: string[] = [];
  const missing: string[] = [];
  const { start, end, hours, weeks, totalHours } = opening;
  const pay = offeredMonthlyPay(opening);
  const expectedEnd = start && weeks ? new Date(Date.parse(start + "T00:00:00Z") + weeks * 604_800_000) : null;
  const blocked = opening.status !== "published" || !opening.verified || !opening.employerActive ||
    opening.positions < 1 || !start || !end || start < today || !weeks || weeks < 1 || weeks > 104 ||
    !hours || hours < 1 || hours > 168 || totalHours !== weeks * hours ||
    !expectedEnd || !Number.isFinite(expectedEnd.getTime()) || expectedEnd.toISOString().slice(0, 10) !== end ||
    pay === null;
  if (blocked || !start || !end || !hours || !weeks || pay === null) {
    return { blocked: true, failed: ["This opening is currently unavailable for matching."], missing, pay };
  }
  const p = student.preferences;
  if (!p.acceptableModes.length) missing.push("Confirm which work modes you can accept.");
  else if (!p.acceptableModes.includes(opening.mode)) failed.push(`This internship requires ${opening.mode === "onsite" ? "on-site" : opening.mode} work.`);
  if (opening.mode !== "remote" && p.requiredDistricts.length) {
    const allowed = p.requiredDistricts.filter((district) => typeof district === "string").map(normalizeDistrict);
    if (!opening.district || !allowed.includes(normalizeDistrict(opening.district))) {
      failed.push("The opening is outside your required districts.");
    }
  }

  const minimum = p.minimumPay === null ? null : monthlyPay(p.minimumPay, p.stipendBasis ?? "month", weeks, hours);
  if (!opening.paid && minimum === null) missing.push("Enter a stipend floor of ₹0 if you accept unpaid internships.");
  else if (minimum !== null && (pay < minimum || (!opening.paid && p.minimumPay !== 0))) {
    failed.push("The stipend is below your minimum requirement.");
  }

  const claimed = new Set(student.skills);
  const missingRequired = opening.skills.filter((skill) => skill.required && !claimed.has(skill.id));
  if (missingRequired.length) failed.push(`Missing mandatory skills: ${missingRequired.map((skill) => skill.name).join(", ")}.`);
  if (p.ppo === "required" && opening.ppo === "not_available") failed.push("Your preference requires a PPO pathway.");

  return { blocked: false, failed, missing, pay };
}
