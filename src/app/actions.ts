"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { signUpSchema } from "@/lib/validations/auth";
import { getPublicSiteUrl } from "@/lib/site-url";
import { internshipDraftFormSchema } from "@/lib/validations/internship-posting";
import { internshipTermsInputSchema } from "@/lib/validations/internship";
import { validatePakkaTerms } from "@/lib/internships/pakka-terms";
const creds = z.object({ email: z.email(), password: z.string().min(1).max(128) });
const studentTaxonomySchema = z.object({
  categoryIds: z.array(z.uuid()).max(100),
  skillIds: z.array(z.string().max(120).regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/)).max(500),
});

function parseStudentTaxonomy(form: FormData) {
  return studentTaxonomySchema.safeParse({
    categoryIds: form.getAll("careerCategoryId"), skillIds: form.getAll("studentSkillId"),
  });
}

async function saveStudentTaxonomy(client: Awaited<ReturnType<typeof createClient>>, selection: z.infer<typeof studentTaxonomySchema>) {
  return client.rpc("save_student_taxonomy", {
    p_category_ids: selection.categoryIds, p_skill_ids: selection.skillIds,
  });
}

export async function saveStudentTaxonomyAction(form: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  const selection = parseStudentTaxonomy(form);
  if (!selection.success || form.get("saveStudentTaxonomy") !== "yes") redirect("/student/skills?taxonomy=error");
  const { error } = await saveStudentTaxonomy(client, selection.data);
  if (error) redirect("/student/skills?taxonomy=error");
  revalidatePath("/student/onboarding");
  revalidatePath("/student/dashboard");
  redirect("/student/skills?taxonomy=saved");
}
export async function signInAction(form: FormData) {
  const v = creds.safeParse({ email: form.get("email"), password: form.get("password") }); if (!v.success) redirect("/login?error=invalid");
  const s = await createClient(); const { error } = await s.auth.signInWithPassword(v.data); if (error) redirect("/login?error=credentials");
  const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login");
  const { data: p } = await s.from("profiles").select("role,onboarding_completed,account_status").eq("id", user.id).maybeSingle();
  if (!p || p.account_status !== "active") redirect("/restricted");
  if (p.role === "student") redirect(p.onboarding_completed ? "/student/dashboard" : "/student/onboarding");
  if (p.role === "employer") redirect(p.onboarding_completed ? "/employer/dashboard" : "/employer/onboarding");
  redirect(p.role === "institution_admin" ? "/institution/dashboard" : "/admin/dashboard");
}
export async function signUpAction(form: FormData) {
  const v = signUpSchema.safeParse({ email: form.get("email"), password: form.get("password"), fullName: form.get("fullName") }); const role = form.get("role");
  if (!v.success) {
    const field = v.error.issues[0]?.path[0];
    redirect(`/register?error=${field === "password" ? "password" : field === "email" ? "email" : "name"}`);
  }
  if (!["student", "employer"].includes(String(role))) redirect("/register?error=role");
  if (form.get("terms") !== "on") redirect("/register?error=terms");
  const s = await createClient();
  const siteUrl = getPublicSiteUrl();
  if (!siteUrl) redirect("/register?error=config");
  const { data, error } = await s.auth.signUp({ ...v.data, options: { emailRedirectTo: `${siteUrl}/auth/callback?next=${role === "student" ? "/student/onboarding" : "/employer/onboarding"}`, data: { full_name: v.data.fullName } } }).catch((cause: unknown) => {
    console.error("Supabase signup request failed", cause instanceof Error ? cause.name : "unknown error");
    redirect("/register?error=signup");
  });
  if (error) {
    console.error("Supabase signup rejected", { code: error.code, status: error.status });
    const message = error.message.toLowerCase();
    if (message.includes("redirect") || message.includes("url")) redirect("/register?error=redirect");
    if (message.includes("password") || message.includes("weak")) redirect("/register?error=password");
    redirect("/register?error=signup");
  }
  if (!data.session) redirect("/verify-email");
  if (role === "employer") { const { error: e } = await s.rpc("register_employer_user"); if (e) { console.error("Employer signup bootstrap failed", { code: e.code, message: e.message }); redirect("/register?error=setup"); } }
  redirect(role === "student" ? "/student/onboarding" : "/employer/onboarding");
}
export async function signOutAction() { const s = await createClient(); await s.auth.signOut(); redirect("/"); }
export async function forgotPasswordAction(form: FormData) { const e = z.email().safeParse(form.get("email")); if (e.success) { const s = await createClient(); const siteUrl = getPublicSiteUrl(); if (siteUrl) await s.auth.resetPasswordForEmail(e.data, { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` }); } redirect("/forgot-password?sent=1"); }
export async function updatePasswordAction(form: FormData) { const p = z.string().min(12).max(128).safeParse(form.get("password")); if (!p.success) redirect("/reset-password?error=password"); const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login?error=session"); const { error } = await s.auth.updateUser({ password: p.data }); if (error) redirect("/reset-password?error=update"); redirect("/login?reset=1"); }
export async function studentOnboardingAction(form: FormData) {
  const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login");
  const taxonomy = form.get("saveStudentTaxonomy") === "yes" ? parseStudentTaxonomy(form) : null;
  if (taxonomy && !taxonomy.success) redirect("/student/onboarding?error=taxonomy");
  const yearText = String(form.get("academicYear") ?? "").trim(), semesterText = String(form.get("semester") ?? "").trim();
  const hoursText = String(form.get("weeklyHours") ?? "").trim(), durationText = String(form.get("durationWeeks") ?? "").trim();
  const year = yearText ? Number(yearText) : undefined, semester = semesterText ? Number(semesterText) : undefined;
  const hours = hoursText ? Number(hoursText) : undefined, duration = durationText ? Number(durationText) : undefined;
  const name = String(form.get("fullName") ?? "").trim(), district = String(form.get("district") ?? "").trim();
  const start = String(form.get("availableFrom") ?? ""), end = String(form.get("availableTo") ?? "");
  let university = String(form.get("universityId") || "") || null, college = String(form.get("collegeId") || "") || null; const program = String(form.get("programId") || "") || null;
  if ((year !== undefined && (!Number.isInteger(year) || year < 2 || year > 8)) || (semester !== undefined && (!Number.isInteger(semester) || semester < 1 || semester > 16)) || (hours !== undefined && (!Number.isInteger(hours) || hours < 1 || hours > 168)) || (duration !== undefined && (!Number.isInteger(duration) || duration < 1 || duration > 104)) || (start && end && end <= start)) redirect("/student/onboarding?error=invalid");
  if (program) {
    const { data: selectedProgram } = await s.from("academic_programs").select("college_id").eq("id", program).maybeSingle();
    if (!selectedProgram) redirect("/student/onboarding?error=program");
    if (college && college !== selectedProgram.college_id) redirect("/student/onboarding?error=program");
    college = selectedProgram.college_id;
  }
  if (college) {
    const { data: selectedCollege } = await s.from("colleges").select("university_id").eq("id", college).maybeSingle();
    if (!selectedCollege) redirect("/student/onboarding?error=college");
    if (university && university !== selectedCollege.university_id) redirect("/student/onboarding?error=college");
    university = selectedCollege.university_id;
  }
  const { data: existing } = await s.from("student_profiles").select("academic_year").eq("profile_id", user.id).maybeSingle();
  const studentValues = { university_id: university, college_id: college, academic_program_id: program, academic_year: year ?? existing?.academic_year ?? 2, semester: semester ?? null, home_district: district || null };
  const studentSave = existing
    ? await s.from("student_profiles").update(studentValues).eq("profile_id", user.id)
    : await s.from("student_profiles").insert({ profile_id: user.id, ...studentValues });
  if (studentSave.error) redirect(`/student/onboarding?error=student&code=${encodeURIComponent(studentSave.error.code)}`);
  if (start && end) { const { error: ae } = await s.from("student_availability").upsert({ student_profile_id: user.id, starts_on: start, ends_on_exclusive: end, max_weekly_hours: hours ?? 20, preferred_weekly_hours: hours ?? null }, { onConflict: "student_profile_id,starts_on,ends_on_exclusive" }); if (ae) redirect("/student/onboarding?error=availability"); }
  const mode = String(form.get("workMode") ?? ""), ppo = String(form.get("ppoPreference") ?? ""), minText = String(form.get("minimumStipendRupees") ?? "").trim();
  const minimum = minText ? Number(minText) : null;
  if ((mode || ppo || minimum !== null || duration !== undefined || hours !== undefined) && minimum !== null && (!Number.isSafeInteger(minimum) || minimum < 0)) redirect("/student/onboarding?error=invalid");
  if (mode || ppo || minimum !== null || duration !== undefined || hours !== undefined) { const { error: pe } = await s.from("student_preferences").upsert({ student_profile_id: user.id, preferred_work_modes: mode ? [mode] : [], acceptable_work_modes: ["remote", "hybrid", "onsite"], preferred_districts: district ? [district] : [], minimum_stipend_paise: minimum === null ? null : minimum * 100, target_stipend_paise: minimum === null ? null : minimum * 100, stipend_basis: minimum === null ? null : "month", ppo_preference: ppo || "indifferent", preferred_duration_weeks: duration ?? null, preferred_weekly_hours: hours ?? null, maximum_weekly_hours: hours ?? 40, required_academic_hours: 0, non_negotiable_requirements: {} }); if (pe) redirect("/student/onboarding?error=preferences"); }
  if (taxonomy?.success) {
    const { error } = await saveStudentTaxonomy(s, taxonomy.data);
    if (error) redirect("/student/onboarding?error=taxonomy");
  }
  revalidatePath("/student/skills");
  const { error: fe } = await s.from("profiles").update({ ...(name ? { full_name: name } : {}), onboarding_completed: true }).eq("id", user.id); if (fe) redirect("/student/onboarding?error=profile"); redirect("/student/dashboard");
}
export async function employerOnboardingAction(form: FormData) {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");

  const parsed = z.object({
    organization_name: z.string().trim().min(2).max(200),
    organization_type: z.enum(["company", "startup", "msme", "nonprofit", "public_sector"]),
    industry: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(100),
  }).safeParse({
    organization_name: form.get("organizationName"),
    organization_type: form.get("organizationType"),
    industry: form.get("industry"),
    district: form.get("district"),
  });
  if (!parsed.success) redirect("/employer/onboarding?error=invalid");

  const { error } = await s.rpc("complete_employer_onboarding", parsed.data);
  if (error) {
    console.error("Employer onboarding save failed", { code: error.code, message: error.message });
    if (error.code === "PGRST202" || error.code === "42883") redirect("/employer/onboarding?error=migration");
    redirect(`/employer/onboarding?error=save&code=${encodeURIComponent(error.code || "unknown")}`);
  }
  redirect("/employer/dashboard");
}

export async function employerProfileUpdateAction(form: FormData) {
  const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer" || profile.account_status !== "active") redirect("/restricted");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/dashboard?error=organization");
  const values = { organization_name: String(form.get("organizationName") ?? "").trim(), industry: String(form.get("industry") ?? "").trim(), district: String(form.get("district") ?? "").trim(), city: String(form.get("city") ?? "").trim() || null, description: String(form.get("description") ?? "").trim() || null, website_url: String(form.get("websiteUrl") ?? "").trim() || null };
  if (values.organization_name.length < 2 || values.industry.length < 2 || values.district.length < 2) redirect("/employer/organization?error=invalid");
  const { error } = await s.from("employer_profiles").update(values).eq("id", membership.employer_profile_id);
  if (error) redirect("/employer/organization?error=save"); redirect("/employer/organization?saved=1");
}

export async function employerSubmitVerificationAction(form: FormData) {
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer" || profile.account_status !== "active") redirect("/restricted");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding?error=organization");
  const gstinRaw = String(form.get("gstin") ?? "").trim().toUpperCase();
  const udyamRaw = String(form.get("udyamRegistration") ?? "").trim();
  const evidenceReferences = String(form.get("evidenceReferences") ?? "").split(/[\r\n,]+/).map((value) => value.trim()).filter(Boolean);
  const parsed = z.object({
    gstin: z.string().regex(/^[0-9A-Z]{15}$/).optional(),
    udyamRegistration: z.string().max(32).optional(),
    evidenceReferences: z.array(z.url().max(500).refine((value) => value.startsWith("https://") || value.startsWith("http://"))).max(5),
  }).safeParse({
    gstin: gstinRaw || undefined,
    udyamRegistration: udyamRaw || undefined,
    evidenceReferences,
  });
  if (!parsed.success || (!parsed.data.gstin && !parsed.data.udyamRegistration && parsed.data.evidenceReferences.length === 0)) {
    redirect("/employer/organization?error=verification");
  }
  const { data: organization } = await s.from("employer_profiles").select("verification_status").eq("id", membership.employer_profile_id).maybeSingle();
  if (organization?.verification_status === "verified") redirect("/employer/organization?verified=1");
  const { error } = await s.rpc("employer_submit_verification", {
    p_gstin: parsed.data.gstin ?? null,
    p_udyam_registration: parsed.data.udyamRegistration ?? null,
    p_evidence_references: parsed.data.evidenceReferences,
  });
  if (error) {
    console.error("Employer verification submission failed", { code: error.code, message: error.message });
    redirect(`/employer/organization?error=verification&code=${encodeURIComponent(error.code ?? "unknown")}`);
  }
  revalidatePath("/employer/organization");
  revalidatePath("/admin/dashboard");
  redirect("/employer/organization?submitted=1");
}

function parseInternshipForm(form: FormData) {
  return internshipDraftFormSchema.safeParse({
    internshipId: form.get("internshipId"), confirmTerms: form.get("confirmTerms"), title: form.get("title"), description: form.get("description"),
    aiDraft: form.get("aiDraft") === "true",
    responsibilities: form.get("responsibilities"), learningObjectives: form.get("learningObjectives"), industry: form.get("industry"),
    workMode: form.get("workMode") || undefined, district: form.get("district"), city: form.get("city"),
    joiningDate: form.get("joiningDate"), durationWeeks: form.get("durationWeeks"), hoursPerWeek: form.get("hoursPerWeek"), paidStatus: form.get("paidStatus") || undefined,
    stipendRupees: form.get("stipendRupees"), stipendBasis: form.get("stipendBasis") || undefined,
    ppo: form.get("ppo"), ppoConditions: form.get("ppoConditions"), requiredSkills: form.get("requiredSkills") ?? "",
    trainableSkills: form.get("trainableSkills") ?? "", skillCategoryIds: form.get("skillCategoryIds") ?? "",
    additionalNotes: form.get("additionalNotes"),
    pakkaWarnings: form.get("pakkaWarnings"), pakkaAmbiguities: form.get("pakkaAmbiguities"), pakkaMissing: form.get("pakkaMissing"),
    availablePositions: form.get("availablePositions"), shortlistQuota: form.get("shortlistQuota"),
  });
}

function draftPayload(value: NonNullable<ReturnType<typeof parseInternshipForm>["data"]>) {
  const content = { ...value };
  delete content.internshipId;
  return {
    ...content, aiDraft: false, confirmTerms: "false", availablePositions: value.availablePositions ?? null,
    trainableSkills: value.trainableSkills.filter((id) => !value.requiredSkills.includes(id)),
  };
}

function stipendFrequencyFromDescription(description: string) {
  const normalized = description.toLowerCase();
  if (/\b(?:weekly|every week|per week|each week)\b|हर हफ्ते|साप्ताहिक/u.test(normalized)) return "weekly" as const;
  if (/\b(?:one[- ]time|single payment|once only)\b|एक बार/u.test(normalized)) return "one_time" as const;
  if (/\b(?:at|upon|after) the end of (?:the )?internship\b|इंटर्नशिप के अंत में/u.test(normalized)) return "end_of_internship" as const;
  return "monthly" as const;
}

async function persistInternshipDraft(value: NonNullable<ReturnType<typeof parseInternshipForm>["data"]>) {
  const draftUrl = value.internshipId ? `/employer/post-internship?id=${value.internshipId}&` : "/employer/post-internship?";
  if (value.aiDraft && value.confirmTerms !== "true") redirect(`${draftUrl}error=ai_review`);
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await s.rpc("save_internship_draft", {
    p_internship_id: value.internshipId || null,
    p_available_positions: value.availablePositions ?? null,
    p_shortlist_quota: value.shortlistQuota,
    p_content: draftPayload(value),
  });
  if (error || !data) {
    console.error("Internship draft save failed", { code: error?.code, message: error?.message });
    redirect(`${draftUrl}error=${error?.code === "22023" ? "skills" : "save"}&code=${encodeURIComponent(error?.code ?? "unknown")}`);
  }
  return { client: s, userId: user.id, internshipId: data as string };
}

export async function saveInternshipDraftAction(form: FormData) {
  const parsed = parseInternshipForm(form);
  if (!parsed.success) redirect("/employer/post-internship?error=invalid");
  const { internshipId } = await persistInternshipDraft(parsed.data);
  revalidatePath("/employer/internships");
  redirect(`/employer/post-internship?id=${internshipId}&saved=1`);
}

export async function publishInternshipAction(form: FormData) {
  const parsed = parseInternshipForm(form);
  if (!parsed.success) redirect("/employer/post-internship?error=invalid");
  const draft = parsed.data;
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer" || profile.account_status !== "active") redirect("/restricted");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  const { data: organization } = membership ? await s.from("employer_profiles").select("verification_status").eq("id", membership.employer_profile_id).maybeSingle() : { data: null };
  if (!organization || organization.verification_status !== "verified") redirect("/employer/post-internship?error=unverified");

  const stipendPaise = draft.paidStatus === "unpaid" ? 0 : Math.round((draft.stipendRupees ?? 0) * 100);
  const additionalTerms: Record<string, unknown> = {
    industry: draft.industry || null,
    notes: draft.additionalNotes || null,
  };
  const termData = internshipTermsInputSchema.safeParse({
    title: draft.title, description: draft.description, responsibilities: draft.responsibilities, learningObjectives: draft.learningObjectives,
    mentorName: null, mentorRole: null, workMode: draft.workMode,
    district: draft.district || null, city: draft.city || null, eligibleAcademicYears: [2, 3, 4, 5, 6, 7, 8],
    joiningDate: draft.joiningDate, durationWeeks: draft.durationWeeks, hoursPerWeek: draft.hoursPerWeek,
    paidStatus: draft.paidStatus, guaranteedStipendPaise: stipendPaise,
    stipendBasis: draft.paidStatus === "unpaid" ? null : draft.stipendBasis ?? null,
    stipendFrequency: draft.paidStatus === "unpaid" ? null : stipendFrequencyFromDescription(draft.description),
    ppo: draft.ppo, ppoConditions: draft.ppoConditions || null, additionalTerms,
  });
  if (!termData.success) {
    const saved = await persistInternshipDraft(draft);
    const fields = [...new Set(termData.error.issues.map((issue) => String(issue.path[0] ?? "")))];
    redirect(`/employer/post-internship?id=${saved.internshipId}&error=terms&fields=${encodeURIComponent(fields.join(","))}`);
  }
  if (draft.availablePositions === undefined) {
    const saved = await persistInternshipDraft(draft);
    redirect(`/employer/post-internship?id=${saved.internshipId}&error=terms&fields=availablePositions`);
  }
  const findings = validatePakkaTerms({
    description: termData.data.description, responsibilities: termData.data.responsibilities, additionalTerms,
    paidStatus: termData.data.paidStatus, stipendPaise, durationWeeks: draft.durationWeeks,
    hoursPerWeek: draft.hoursPerWeek, joiningDate: draft.joiningDate, ppo: draft.ppo, ppoConditions: draft.ppoConditions,
  });
  const blocking = findings.filter((finding) => finding.severity === "block");
  const review = findings.filter((finding) => finding.severity === "review");
  const { internshipId } = await persistInternshipDraft(draft);
  if (draft.confirmTerms !== "true") redirect(`/employer/post-internship?id=${internshipId}&error=confirm`);
  if (blocking.length) redirect(`/employer/post-internship?id=${internshipId}&error=pakka&code=${encodeURIComponent(blocking[0].code)}`);

  const terms = {
    available_positions: draft.availablePositions,
    title: termData.data.title, description: termData.data.description,
    responsibilities: termData.data.responsibilities, learning_objectives: termData.data.learningObjectives,
    mentor_name: termData.data.mentorName, mentor_role: termData.data.mentorRole,
    work_mode: termData.data.workMode, district: termData.data.district, city: termData.data.city,
    eligible_academic_years: termData.data.eligibleAcademicYears,
    earliest_start_date: termData.data.joiningDate, latest_start_date: termData.data.joiningDate,
    min_duration_weeks: termData.data.durationWeeks, preferred_duration_weeks: termData.data.durationWeeks, max_duration_weeks: termData.data.durationWeeks,
    min_weekly_hours: termData.data.hoursPerWeek, preferred_weekly_hours: termData.data.hoursPerWeek, max_weekly_hours: termData.data.hoursPerWeek,
    min_total_hours: termData.data.durationWeeks * termData.data.hoursPerWeek, max_total_hours: termData.data.durationWeeks * termData.data.hoursPerWeek,
    paid_status: termData.data.paidStatus, guaranteed_stipend_paise: termData.data.guaranteedStipendPaise,
    stipend_basis: termData.data.stipendBasis, stipend_frequency: termData.data.stipendFrequency,
      ppo: termData.data.ppo, ppo_conditions: termData.data.ppoConditions,
      required_skill_ids: draft.requiredSkills,
      trainable_skill_ids: draft.trainableSkills.filter((id) => !draft.requiredSkills.includes(id)),
      skill_category_ids: draft.skillCategoryIds, eligible_program_ids: [],
      additional_terms: {
      ...additionalTerms, pakkaReviewRequired: review.length > 0 || draft.pakkaWarnings.length > 0 || draft.pakkaAmbiguities.length > 0,
      pakkaCodes: [...review.map((finding) => finding.code), ...(draft.pakkaWarnings.length ? ["ai_safety_review"] : []), ...(draft.pakkaAmbiguities.length ? ["ai_ambiguity_review"] : [])],
      pakkaWarnings: [...review.map((finding) => finding.message), ...draft.pakkaWarnings, ...draft.pakkaAmbiguities],
    },
  };
  const { error, data: versionId } = await s.rpc("publish_internship_draft", { p_internship_id: internshipId, p_terms: terms });
  if (error) {
    console.error("Internship publish failed", { code: error.code, message: error.message });
    redirect(`/employer/post-internship?id=${internshipId}&error=publish&code=${encodeURIComponent(error.code ?? "unknown")}`);
  }
  revalidatePath("/employer/internships");
  revalidatePath("/student/opportunities");
  revalidatePath("/admin/dashboard");
  redirect(`/employer/internships?saved=${versionId ? "published" : "review"}`);
}

export async function employerChangeInternshipStatusAction(form: FormData) {
  const id = z.uuid().safeParse(form.get("internshipId"));
  const status = z.enum(["published", "paused", "closed"]).safeParse(form.get("status"));
  if (!id.success || !status.success) redirect("/employer/internships?error=invalid");
  const s = await createClient();
  const { error } = await s.rpc("employer_change_internship_status", { p_internship_id: id.data, p_status: status.data });
  if (error) {
    console.error("Employer internship status change failed", { code: error.code, message: error.message });
    redirect(`/employer/internships?error=status&code=${encodeURIComponent(error.code ?? "unknown")}`);
  }
  revalidatePath("/employer/internships");
  revalidatePath("/student/opportunities");
  redirect("/employer/internships?saved=status");
}

export async function adminReviewEmployerAction(form: FormData) {
  const verificationId = z.uuid().safeParse(form.get("verificationId"));
  const decision = z.enum(["verified", "rejected"]).safeParse(form.get("decision"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!verificationId.success || !decision.success || reason.length > 1000 || (decision.data === "rejected" && reason.length < 5)) redirect("/admin/dashboard?error=review");
  const s = await createClient();
  const { error } = await s.rpc("admin_review_employer_verification", { p_verification_id: verificationId.data, p_decision: decision.data, p_reason: reason || null });
  if (error) { console.error("Employer review failed", { code: error.code, message: error.message }); redirect(`/admin/dashboard?error=review&code=${encodeURIComponent(error.code ?? "unknown")}`); }
  revalidatePath("/admin/dashboard");
  revalidatePath("/employer/dashboard");
  revalidatePath("/employer/organization");
  redirect("/admin/dashboard?reviewed=1");
}

export async function adminSetInternshipStatusAction(form: FormData) {
  const id = z.uuid().safeParse(form.get("internshipId"));
  const status = z.enum(["published", "paused", "closed", "rejected"]).safeParse(form.get("status"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!id.success || !status.success || reason.length > 500 || (status.data === "rejected" && reason.length < 5)) redirect("/admin/dashboard?error=internship");
  const s = await createClient();
  const { error } = await s.rpc("admin_set_internship_status", { p_internship_id: id.data, p_status: status.data, p_reason: reason });
  if (error) { console.error("Admin internship review failed", { code: error.code, message: error.message }); redirect(`/admin/dashboard?error=internship&code=${encodeURIComponent(error.code ?? "unknown")}`); }
  revalidatePath("/admin/dashboard"); revalidatePath("/student/opportunities"); revalidatePath("/employer/internships");
  redirect("/admin/dashboard?updated=1");
}

export async function adminResolveFlagAction(form: FormData) {
  const id = z.uuid().safeParse(form.get("flagId"));
  const resolution = z.enum(["resolved", "dismissed"]).safeParse(form.get("resolution"));
  const note = String(form.get("note") ?? "").trim();
  if (!id.success || !resolution.success || note.length < 5 || note.length > 2000) redirect("/admin/dashboard?error=flag");
  const s = await createClient();
  const { error } = await s.rpc("admin_resolve_internship_flag", { p_flag_id: id.data, p_resolution: resolution.data, p_note: note });
  if (error) { console.error("Flag review failed", { code: error.code, message: error.message }); redirect(`/admin/dashboard?error=flag&code=${encodeURIComponent(error.code ?? "unknown")}`); }
  revalidatePath("/admin/dashboard");
  redirect("/admin/dashboard?flagged=1");
}


