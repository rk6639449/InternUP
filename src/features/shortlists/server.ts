import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.generated";

type SessionClient = Awaited<ReturnType<typeof createClient>>;
type Functions = Database["public"]["Functions"];
export type ShortlistEntry = Functions["employer_recruitment_entries"]["Returns"][number];
export type StudentInvitation = Functions["student_recruitment_inbox"]["Returns"][number];
export type RecruitmentStats = Functions["employer_recruitment_stats"]["Returns"][number];
type EmployerOffer = Functions["employer_offer_history"]["Returns"][number];

export async function loadPrivateShortlist(client: SessionClient) {
  const { data, error } = await client.rpc("employer_recruitment_entries");
  if (error) throw new Error("Private shortlist could not load");
  return (data ?? []) as ShortlistEntry[];
}

export async function loadStudentInvitations(client: SessionClient) {
  const { data, error } = await client.rpc("student_recruitment_inbox");
  if (error) throw new Error("Student invitations could not load");
  return (data ?? []) as StudentInvitation[];
}

export async function loadRecruitmentStats(client: SessionClient): Promise<RecruitmentStats[]> {
  const { data, error } = await client.rpc("employer_recruitment_stats");
  if (error) throw new Error("Recruitment seats could not load");
  return data ?? [];
}

export async function loadEmployerOfferHistory(client: SessionClient): Promise<EmployerOffer[]> {
  const { data, error } = await client.rpc("employer_offer_history");
  if (error) throw new Error("Offer history could not load");
  return data ?? [];
}
