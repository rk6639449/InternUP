import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

export type TrustedProfile = {
  id: string;
  full_name: string;
  role: "student" | "employer" | "institution_admin" | "platform_admin";
  onboarding_completed: boolean;
  account_status: "active" | "suspended" | "deleted";
};

export async function getCurrentProfile(): Promise<TrustedProfile | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("id,full_name,role,onboarding_completed,account_status").eq("id", user.id).maybeSingle();
  return (data as TrustedProfile | null) ?? null;
}

export async function requireProfile(): Promise<TrustedProfile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.account_status !== "active") redirect("/restricted");
  if (profile.role === "student" && !profile.onboarding_completed) redirect("/student/onboarding");
  if (profile.role === "employer" && !profile.onboarding_completed) redirect("/employer/onboarding");
  return profile;
}

export function roleHome(profile: TrustedProfile) {
  if (profile.account_status !== "active") return "/restricted";
  if (profile.role === "student") return profile.onboarding_completed ? "/student/dashboard" : "/student/onboarding";
  if (profile.role === "employer") return profile.onboarding_completed ? "/employer/dashboard" : "/employer/onboarding";
  return profile.role === "institution_admin" ? "/institution/dashboard" : "/admin/dashboard";
}

export function safeInternalPath(value: FormDataEntryValue | string | null, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}
