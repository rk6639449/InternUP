import type { Opening, StudentInput } from "./types.ts";
import { availabilityFit } from "./availability.ts";
import { normalizeDistrict } from "./constraints.ts";

export function explainMatch(student: StudentInput, opening: Opening, matchedCount: number, skillCount: number, interest: number | null) {
  return [
    ...availabilityFit(student, opening).notes,
    ...(skillCount ? [`Matches ${matchedCount} of ${skillCount} skills in the posting.`] : ["This role lists no skill prerequisites."]),
    ...(interest === 1 ? ["The internship matches a selected career interest."] : []),
    ...(student.preferences.minimumPay !== null ? ["The stipend meets the stated minimum."] : []),
    ...(student.preferences.preferredModes.includes(opening.mode) ? ["The role supports a preferred work mode."] : []),
    ...(opening.mode !== "remote" && opening.district && student.preferences.preferredDistricts
      .map(normalizeDistrict).includes(normalizeDistrict(opening.district)) ? ["The internship is in a preferred district."] : []),
    ...(opening.ppo === "case_by_case" ? ["A conditional PPO pathway is available."] : opening.ppo === "available" ? ["The posting has a PPO pathway."] : []),
  ];
}
