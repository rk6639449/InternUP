"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { signUpSchema } from "@/lib/validations/auth";
const creds = z.object({ email: z.email(), password: z.string().min(1).max(128) });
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
  const siteUrl = process.env.NODE_ENV === "development" ? "http://localhost:3000" : process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) redirect("/register?error=config");
  const { data, error } = await s.auth.signUp({ ...v.data, options: { emailRedirectTo: `${siteUrl}/auth/callback?next=${role === "student" ? "/student/onboarding" : "/employer/onboarding"}`, data: { full_name: v.data.fullName } } });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("redirect") || message.includes("url")) redirect("/register?error=redirect");
    if (message.includes("password") || message.includes("weak")) redirect("/register?error=password");
    redirect("/register?error=signup");
  }
  if (!data.session) redirect("/verify-email");
  if (role === "employer") { const { error: e } = await s.rpc("register_employer_user"); if (e) redirect("/restricted?error=setup"); }
  redirect(role === "student" ? "/student/onboarding" : "/employer/onboarding");
}
export async function signOutAction() { const s = await createClient(); await s.auth.signOut(); redirect("/"); }
export async function forgotPasswordAction(form: FormData) { const e = z.email().safeParse(form.get("email")); if (e.success) { const s = await createClient(); const siteUrl = process.env.NODE_ENV === "development" ? "http://localhost:3000" : process.env.NEXT_PUBLIC_SITE_URL; if (siteUrl) await s.auth.resetPasswordForEmail(e.data, { redirectTo: `${siteUrl}/auth/callback?next=/reset-password` }); } redirect("/forgot-password?sent=1"); }
export async function updatePasswordAction(form: FormData) { const p = z.string().min(12).max(128).safeParse(form.get("password")); if (!p.success) redirect("/reset-password?error=password"); const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login?error=session"); const { error } = await s.auth.updateUser({ password: p.data }); if (error) redirect("/reset-password?error=update"); redirect("/login?reset=1"); }
export async function studentOnboardingAction(form: FormData) {
  const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login");
  const yearText=String(form.get("academicYear")??"").trim(), semesterText=String(form.get("semester")??"").trim();
  const hoursText=String(form.get("weeklyHours")??"").trim(), durationText=String(form.get("durationWeeks")??"").trim();
  const year=yearText ? Number(yearText) : undefined, semester=semesterText ? Number(semesterText) : undefined;
  const hours=hoursText ? Number(hoursText) : undefined, duration=durationText ? Number(durationText) : undefined;
  const name=String(form.get("fullName")??"").trim(), district=String(form.get("district")??"").trim();
  const start=String(form.get("availableFrom")??""), end=String(form.get("availableTo")??"");
  let university=String(form.get("universityId")||"")||null, college=String(form.get("collegeId")||"")||null; const program=String(form.get("programId")||"")||null;
  if((year!==undefined&&(!Number.isInteger(year)||year<2||year>8))||(semester!==undefined&&(!Number.isInteger(semester)||semester<1||semester>16))||(hours!==undefined&&(!Number.isInteger(hours)||hours<1||hours>168))||(duration!==undefined&&(!Number.isInteger(duration)||duration<1||duration>104))||(start&&end&&end<=start)) redirect("/student/onboarding?error=invalid");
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
  const {data:existing}=await s.from("student_profiles").select("academic_year").eq("profile_id",user.id).maybeSingle();
  const studentValues={university_id:university,college_id:college,academic_program_id:program,academic_year:year??existing?.academic_year??2,semester:semester??null,home_district:district||null};
  const studentSave=existing
    ? await s.from("student_profiles").update(studentValues).eq("profile_id",user.id)
    : await s.from("student_profiles").insert({profile_id:user.id,...studentValues});
  if(studentSave.error) redirect(`/student/onboarding?error=student&code=${encodeURIComponent(studentSave.error.code)}`);
  if(start&&end){const {error:ae}=await s.from("student_availability").upsert({student_profile_id:user.id,starts_on:start,ends_on_exclusive:end,max_weekly_hours:hours??20,preferred_weekly_hours:hours??null},{onConflict:"student_profile_id,starts_on,ends_on_exclusive"}); if(ae) redirect("/student/onboarding?error=availability");}
  const mode=String(form.get("workMode")??""), ppo=String(form.get("ppoPreference")??""), minText=String(form.get("minimumStipendRupees")??"").trim();
  const minimum=minText?Number(minText):null;
  if((mode||ppo||minimum!==null||duration!==undefined||hours!==undefined)&&minimum!==null&&(!Number.isSafeInteger(minimum)||minimum<0)) redirect("/student/onboarding?error=invalid");
  if(mode||ppo||minimum!==null||duration!==undefined||hours!==undefined){const {error:pe}=await s.from("student_preferences").upsert({student_profile_id:user.id,preferred_work_modes:mode?[mode]:[],acceptable_work_modes:["remote","hybrid","onsite"],preferred_districts:district?[district]:[],minimum_stipend_paise:minimum===null?null:minimum*100,target_stipend_paise:minimum===null?null:minimum*100,stipend_basis:minimum===null?null:"month",ppo_preference:ppo||"indifferent",preferred_duration_weeks:duration??null,preferred_weekly_hours:hours??null,maximum_weekly_hours:hours??40,required_academic_hours:0,non_negotiable_requirements:{}}); if(pe) redirect("/student/onboarding?error=preferences");}
  const interest=String(form.get("careerInterest")??"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); if(interest) await s.from("student_interests").upsert({student_profile_id:user.id,interest_key:interest,priority:1},{onConflict:"student_profile_id,interest_key"});
  const {error:fe}=await s.from("profiles").update({...(name?{full_name:name}:{}),onboarding_completed:true}).eq("id",user.id); if(fe) redirect("/student/onboarding?error=profile"); redirect("/student/dashboard");
}
export async function employerOnboardingAction(form: FormData) { const s = await createClient(); const { data: { user } } = await s.auth.getUser(); if (!user) redirect("/login"); const args = { organization_name: String(form.get("organizationName")??"").trim(), organization_type: String(form.get("organizationType")??"company"), industry: String(form.get("industry")??"").trim(), district: String(form.get("district")??"").trim() }; if (args.organization_name.length < 2 || args.industry.length < 2 || args.district.length < 2) redirect("/employer/onboarding?error=invalid"); const { error } = await s.rpc("complete_employer_onboarding", args); if (error) redirect("/employer/onboarding?error=save"); redirect("/employer/dashboard"); }


