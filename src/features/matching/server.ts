import "server-only";

import { createServiceClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import type { Opening, StudentInput } from "./types";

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
