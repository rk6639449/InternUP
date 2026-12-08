import { createHash } from "node:crypto";
import { evaluatePair, rankEmployer } from "./matching.ts";
import type { Match, Opening, StudentInput } from "./types.ts";

export const PROMINENT_POSITIONS = 5;
const MAX_ADJUSTMENT = 0.06;
const DEFAULT_COEFFICIENT = 0.015;

type Candidate = { identity: string; match: Match };
type Pool = { openingId: string; candidates: Candidate[] };

export function candidatePools(openings: Opening[], students: StudentInput[], today: string): Pool[] {
  return openings.map((opening) => ({
    openingId: opening.id,
    candidates: students.map((student) => {
      const code = createHash("sha256").update(`${opening.id}:${student.id}`).digest("hex");
      return { identity: student.id, match: evaluatePair({ ...student, id: code }, opening, today) };
    }),
  }));
}

export function allocateFairSpread(pools: Pool[], coefficient = Number(process.env.FAIRSPREAD_COEFFICIENT ?? DEFAULT_COEFFICIENT)) {
  const weight = Number.isFinite(coefficient) ? Math.max(0, coefficient) : DEFAULT_COEFFICIENT;
  const remaining = new Map([...pools].sort((a, b) => a.openingId < b.openingId ? -1 : a.openingId > b.openingId ? 1 : 0)
    .map(({ openingId, candidates }) => [openingId, candidates
      .filter(({ match }) => match.eligibility === "eligible" && !match.blocked && match.reciprocalScore !== null)
      .sort((a, b) => rankEmployer(a.match, b.match))]));
  const exposure = new Map<string, number>();
  const allocated = new Map<string, Candidate[]>([...remaining.keys()].map((id) => [id, []]));
  const adjusted = ({ identity, match }: Candidate) => Math.max(0,
    match.reciprocalScore! - Math.min(weight * (exposure.get(identity) ?? 0), MAX_ADJUSTMENT));

  // Once selected, a candidate leaves this opening's pool. Every subsequent
  // exposure used to evaluate that candidate therefore belongs to another list.
  for (let depth = 0; depth < PROMINENT_POSITIONS; depth++) {
    for (const [openingId, pool] of remaining) {
      if (!pool.length) continue;
      let best = 0;
      let bestScore = adjusted(pool[0]);
      for (let index = 1; index < pool.length; index++) {
        const score = adjusted(pool[index]);
        if (score > bestScore) {
          best = index;
          bestScore = score;
        }
      }
      // Pools are already sorted by original rank, so exact ties retain it.
      const [candidate] = pool.splice(best, 1);
      allocated.get(openingId)!.push(candidate);
      exposure.set(candidate.identity, (exposure.get(candidate.identity) ?? 0) + 1);
    }
  }

  for (const [openingId, pool] of remaining) allocated.get(openingId)!.push(...pool);
  return allocated;
}

export function compareExposure(pools: Pool[]) {
  const baseline = allocateFairSpread(pools, 0);
  return { highestMatch: exposureMetrics(baseline), fairSpread: exposureMetrics(allocateFairSpread(pools)) };
}

function exposureMetrics(allocations: Map<string, Candidate[]>) {
  const exposure = new Map<string, number>();
  let positions = 0;
  let score = 0;
  for (const pool of allocations.values()) {
    for (const { identity, match } of pool.slice(0, PROMINENT_POSITIONS)) {
      exposure.set(identity, (exposure.get(identity) ?? 0) + 1);
      positions++;
      score += match.reciprocalScore!;
    }
  }
  return { uniqueStudents: exposure.size, positions, maxExposure: Math.max(0, ...exposure.values()), meanCompatibility: positions ? score / positions : 0 };
}
