import { createClient } from "@supabase/supabase-js";
import { indiaToday } from "../src/features/matching/constraints.ts";
import { candidatePools, compareExposure } from "../src/features/matching/fairspread.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const [openings, students] = await Promise.all([db.rpc("fixed_match_openings"), db.rpc("fairspread_student_inputs")]);
if (openings.error || students.error) throw new Error("Could not load hosted allocation inputs");
const pools = candidatePools(openings.data, students.data, indiaToday());
console.log(JSON.stringify({ dataset: "Active hosted internships and eligible students", openings: pools.length, ...compareExposure(pools) }, null, 2));

// Six identical candidate pools deliberately concentrate all highest-match slots
// on five students. The small score gap lets the exposure adjustment spread them.
const stressPools = Array.from({ length: 6 }, (_, opening) => ({
  openingId: `opening-${opening}`,
  candidates: Array.from({ length: 12 }, (_, student) => ({
    identity: `student-${student}`,
    match: { studentId: `student-${student}`, eligibility: "eligible", blocked: false,
      reciprocalScore: 0.91 - 0.003 * student, employerScore: 0.9, skillCoverage: 0.9 },
  })),
}));
console.log(JSON.stringify({ dataset: "Synthetic concentration stress test", openings: stressPools.length, ...compareExposure(stressPools) }, null, 2));
