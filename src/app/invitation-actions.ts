"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { indiaToday } from "@/features/matching/constraints";
import { evaluatePair } from "@/features/matching/matching";
import { loadEmployerCandidates, loadMatchOpenings } from "@/features/matching/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const employerCommand = z.object({
  internshipId: z.uuid(),
  candidateCode: z.string().regex(/^[a-f0-9]{64}$/),
  operation: z.enum(["shortlist", "invite", "archive", "withdraw"]),
});

export async function updatePrivateShortlist(form: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const command = employerCommand.safeParse({
    internshipId: form.get("internshipId"), candidateCode: form.get("candidateCode"), operation: form.get("operation"),
  });
  if (!command.success) redirect("/employer/shortlists?update=invalid");
  const { internshipId, candidateCode, operation } = command.data;
  const sort = form.get("sort") === "highest" ? "highest" : "recommended";
  const path = `/employer/shortlists?internship=${internshipId}&sort=${sort}`;
  let termsVersion: string | null = null;

  if (operation === "withdraw") {
    const { data, error } = await client.rpc("withdraw_recruitment_invitation", { p_internship: internshipId, p_candidate: candidateCode });
    if (error) redirect(`${path}&update=error#private-shortlist`);
    if (data !== "withdrawn") redirect(`${path}&update=unavailable#private-shortlist`);
    refreshRecruitment();
    redirect(`${path}&update=withdraw#private-shortlist`);
  }

  if (operation !== "archive") {
    const openings = await loadMatchOpenings(client).catch(() => null);
    if (!openings) redirect(`${path}&update=error`);
    const opening = openings.find((item) => item.id === internshipId);
    if (!opening) redirect(`${path}&update=unavailable`);
    const candidates = await loadEmployerCandidates(client, opening).catch(() => null);
    if (!candidates) redirect(`${path}&update=error`);
    const candidate = candidates.find((item) => item.id === candidateCode);
    if (!candidate || evaluatePair(candidate, opening, indiaToday()).eligibility !== "eligible") {
      redirect(`${path}&update=unavailable`);
    }
    termsVersion = opening.versionId;
  }

  let errorCode: string | undefined;
  try {
    const { error } = await createServiceClient().rpc("manage_private_shortlist", {
      p_employer: user.id, p_internship: internshipId, p_terms_version: termsVersion,
      p_candidate: candidateCode, p_operation: operation,
    });
    errorCode = error ? error.code || "unknown" : undefined;
  } catch {
    errorCode = "unknown";
  }
  if (errorCode) {
    if (errorCode === "23514") redirect(`${path}&update=limit`);
    if (errorCode === "42501") redirect("/employer/shortlists?update=unavailable");
    if (errorCode === "55000" || errorCode === "22023") redirect(`${path}&update=unavailable`);
    redirect(`${path}&update=error`);
  }

  refreshRecruitment();
  redirect(`${path}&update=${operation}#private-shortlist`);
}

const responseCommand = z.object({ invitationId: z.uuid(), decision: z.enum(["accepted", "declined"]) });

export async function respondToInternshipInvitation(form: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const command = responseCommand.safeParse({ invitationId: form.get("invitationId"), decision: form.get("decision") });
  if (!command.success) redirect("/student/applications?invitation=error");
  const { invitationId, decision } = command.data;
  const { data, error } = await client.rpc("confirm_recruitment_invitation", {
    p_invitation: invitationId, p_decision: decision,
  });
  if (error) {
    redirect("/student/applications?invitation=error#invitations");
  }
  const response = z.enum(["accepted", "declined", "unavailable", "expired", "position_filled", "conflict"]).safeParse(data);
  refreshRecruitment();
  redirect(`/student/applications?invitation=${response.success ? response.data : "error"}#invitation-${invitationId}`);
}

export async function updateRecruitmentContact(form: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const invitationId = z.uuid().safeParse(form.get("invitationId"));
  const consent = z.enum(["share", "revoke"]).safeParse(form.get("consent"));
  if (!invitationId.success || !consent.success) redirect("/student/applications?invitation=error");
  const { data, error } = await client.rpc("set_recruitment_contact_consent", { p_invitation: invitationId.data, p_share: consent.data === "share" });
  refreshRecruitment();
  redirect(`/student/applications?invitation=${error || !data ? "contact_error" : consent.data}#invitation-${invitationId.data}`);
}

function refreshRecruitment() {
  revalidatePath("/student/applications");
  revalidatePath("/student/dashboard");
  revalidatePath("/student/matches");
  revalidatePath("/student/opportunities");
  revalidatePath("/employer/shortlists");
  revalidatePath("/employer/internships");
  revalidatePath("/employer/offers");
}
