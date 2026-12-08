import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.generated";

type SessionClient = Awaited<ReturnType<typeof createClient>>;
type Functions = Database["public"]["Functions"];
export type ShortlistEntry = Functions["employer_private_shortlist"]["Returns"][number];
export type StudentInvitation = Functions["student_invitation_inbox"]["Returns"][number];

export async function loadPrivateShortlist(client: SessionClient) {
  const { data, error } = await client.rpc("employer_private_shortlist");
  if (error) throw new Error("Private shortlist could not load");
  return (data ?? []) as ShortlistEntry[];
}

export async function loadStudentInvitations(client: SessionClient) {
  const { data, error } = await client.rpc("student_invitation_inbox");
  if (error) throw new Error("Student invitations could not load");
  return (data ?? []) as StudentInvitation[];
}
