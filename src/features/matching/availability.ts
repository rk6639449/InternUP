import type { Interval, Opening, StudentInput } from "./types.ts";

const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;
const timestamp = (date: string) => Date.parse(date + "T00:00:00Z");

export function availabilityFit(student: StudentInput, opening: Opening) {
  const { start, end, hours } = opening;
  if (!start || !end || !hours) return { score: null, notes: [] };
  const interval = { start, end };
  const cap = student.preferences.maxHours;
  const notes: string[] = [];
  // The settings form stores 168 when the student leaves the overall cap blank.
  let score = cap === null || cap === 168 ? null : Math.min(cap / hours, 1);

  if (student.availability.length) {
    const startTime = timestamp(start);
    const endTime = timestamp(end);
    const best = student.availability.map((window) => {
      const overlap = Math.max(0, Math.min(endTime, timestamp(window.end)) - Math.max(startTime, timestamp(window.start)));
      const dateFit = overlap / (endTime - startTime);
      const capacity = Math.min(window.maxHours, cap ?? window.maxHours);
      return { dateFit, capacity, fit: dateFit * Math.min(capacity / hours, 1) };
    }).sort((a, b) => b.fit - a.fit || b.dateFit - a.dateFit || b.capacity - a.capacity)[0];
    score = best.fit;
    if (best.dateFit < 1) notes.push("No single availability window covers the entire internship.");
    if (best.dateFit > 0 && best.capacity < hours) notes.push(`The role needs ${hours} hours per week. The best fitting window allows ${best.capacity}.`);
  } else if (cap !== null && cap < hours) {
    notes.push(`The role needs ${hours} hours per week. The stated maximum is ${cap}.`);
  }
  if (student.blackouts.some((range) => overlaps(interval, range))) notes.push("The internship overlaps an unavailable period.");
  if (student.commitments.some((range) => overlaps(interval, range))) notes.push("The internship overlaps an existing commitment.");
  const hasConflict = [...student.blackouts, ...student.commitments].some((range) => overlaps(interval, range));
  if (hasConflict) score = 0;
  if (!student.availability.length) notes.push("Availability dates are not provided.");
  else if (score === 1) notes.push("One availability window covers the dates and weekly hours.");
  return { score, notes };
}
