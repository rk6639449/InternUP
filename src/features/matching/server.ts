import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import type { Opening, StudentInput } from "./types";
import { allocateFairSpread, candidatePools } from "./fairspread";

type SessionClient = Awaited<ReturnType<typeof createClient>>;

export async function loadMyMatchProfile(client: SessionClient) {
  const { data, error } = await client.rpc("fixed_match_my_profile");
  if (error) throw new Error("Matching profile could not load");
  return data as StudentInput | null;
}

export async function loadMatchOpenings(client: SessionClient) {
  const { data, error } = await client.rpc("fixed_match_openings");
  if (error) throw new Error("Matching openings could not load");
  return (data ?? []) as Opening[];
}

export async function loadEmployerCandidates(client: SessionClient, opening: Opening) {
  const { data: { user } } = await client.auth.getUser();
  if (!user) throw new Error("Employer session required");
  const db = createServiceClient();
  const { data, error } = await db.rpc("fixed_match_candidates", {
    p_viewer: user.id, p_internship: opening.id, p_terms_version: opening.versionId,
  });
  if (error) throw new Error("Candidates could not load for this opening");
  return (data ?? []) as StudentInput[];
}

export async function loadFairSpreadOrder(openingId: string, today: string) {
  const db = createServiceClient();
  const [openings, students] = await Promise.all([db.rpc("fixed_match_openings"), db.rpc("fairspread_student_inputs")]);
  if (openings.error || students.error) throw new Error("FairSpread could not load");
  const pools = candidatePools(openings.data as Opening[], students.data as StudentInput[], today);
  return allocateFairSpread(pools).get(openingId)?.map(({ match }) => match.studentId) ?? [];
}
