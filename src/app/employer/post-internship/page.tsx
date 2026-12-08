import Link from "next/link";
import { redirect } from "next/navigation";
import { DashboardShell, PageHeading } from "@/components/dashboard-shell";
import { InternshipEditor } from "@/components/internship-editor";
import { createClient } from "@/lib/supabase/server";
import { loadSkillCatalog } from "@/lib/skills/server";

export const instant = false;

const nav = [
  { label: "Overview", href: "/employer/dashboard", icon: "⌂" },
  { label: "Post Internship", href: "/employer/post-internship", icon: "＋" },
  { label: "My Internships", href: "/employer/internships", icon: "▤" },
  { label: "Candidate Recommendations", href: "/employer/shortlists", icon: "◎" },
  { label: "Offers", href: "/employer/offers", icon: "✉" },
  { label: "Organization Profile", href: "/employer/organization", icon: "◉" },
  { label: "Settings", href: "/employer/settings", icon: "⚙" },
];

function asFormValues(content: Record<string, unknown> | null): Record<string, string> {
  if (!content) return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(content)) {
    if (Array.isArray(value)) result[key] = value.join("\n");
    else if (value === null || value === undefined) result[key] = "";
    else result[key] = String(value);
  }
  return result;
}

const errors: Record<string, string> = {
  invalid: "Some form values are invalid. Review the marked fields and try again.",
  confirm: "Review the complete terms and confirm them before submitting.",
  terms: "Review the required fields before publishing. Your draft was saved.",
  pakka: "Pakka Terms blocked this posting. Remove any applicant fee or deposit, then save again.",
  unverified: "Your organization must be verified by Kasauti before it can publish an internship.",
  save: "The draft could not be saved. Check your connection and try again.",
  publish: "The posting could not be published. Review the entered terms and retry.",
  skills: "Select active skills and categories from the catalog. Refresh if your selections have changed.",
  ai_review: "Review your AI draft and confirm its details before saving.",
};

const fieldErrors = new Map(Object.entries({
  title: "Enter a title between 3 and 160 characters.",
  description: "Enter a description of at least 20 characters.",
  responsibilities: "Add at least one responsibility. Each entry must be 3 to 500 characters.",
  learningObjectives: "Add at least one learning objective. Each entry must be 3 to 500 characters.",
  workMode: "Choose a work mode.",
  district: "Enter a district of at most 100 characters.",
  city: "Enter a city of at most 100 characters.",
  joiningDate: "Enter a valid joining date.",
  durationWeeks: "Enter a duration from 1 to 104 weeks.",
  hoursPerWeek: "Enter weekly working hours from 1 to 168.",
  availablePositions: "Enter the number of available positions, from 1 to 100.",
  paidStatus: "Choose paid or unpaid.",
  guaranteedStipendPaise: "Enter a valid stipend amount greater than zero for a paid role.",
  stipendBasis: "Choose whether the stipend is per month, per hour, or for the whole internship.",
  ppo: "Choose whether a PPO is available.",
  ppoConditions: "Describe the criteria for receiving a PPO.",
}));

export default async function PostInternshipPage({ searchParams }: {
  searchParams: Promise<{ id?: string; saved?: string; error?: string; code?: string; fields?: string }>;
}) {
  const query = await searchParams;
  const issues = query.error === "terms"
    ? (typeof query.fields === "string" ? query.fields.split(",").slice(0, 20) : []).flatMap((field) => fieldErrors.get(field) ?? [])
    : [];
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status,onboarding_completed").eq("id", user.id).maybeSingle();
  if (!profile || profile.account_status !== "active") redirect("/restricted");
  if (profile.role !== "employer") redirect(profile.role === "student" ? "/student/dashboard" : "/admin/dashboard");
  if (!profile.onboarding_completed) redirect("/employer/onboarding");

  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding?error=organization");
  const { data: organization } = await s.from("employer_profiles").select("verification_status").eq("id", membership.employer_profile_id).maybeSingle();
  if (!organization) redirect("/restricted");

  let internshipId = query.id;
  if (internshipId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(internshipId)) redirect("/employer/post-internship?error=invalid");
  if (internshipId) {
    const { data: requestedDraft } = await s.from("internships").select("id").eq("id", internshipId).eq("employer_profile_id", membership.employer_profile_id).eq("status", "draft").maybeSingle();
    if (!requestedDraft) redirect("/employer/internships?error=notfound");
  }
  if (!internshipId) {
    const { data: draft } = await s.from("internships").select("id").eq("employer_profile_id", membership.employer_profile_id).eq("status", "draft").order("created_at", { ascending: false }).limit(1).maybeSingle();
    internshipId = draft?.id;
  }

  const [catalog, { data: draftContent }] = await Promise.all([
    loadSkillCatalog(s),
    internshipId ? s.from("internship_drafts").select("content").eq("internship_id", internshipId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const content = (draftContent?.content ?? null) as Record<string, unknown> | null;
  const initial = asFormValues(content);

  return <DashboardShell name={profile.full_name} role="Employer" items={nav} activeHref="/employer/post-internship">
    <PageHeading eyebrow="Employer workspace" title={internshipId ? "Continue your draft" : "Post an internship"} description="Describe the real work, review the generated details, and publish clear terms for students." action={<Link href="/employer/internships" className="text-sm font-semibold text-emerald-800">My internships →</Link>} />
    {query.saved && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">Draft saved. You can return and finish it any time.</p>}
    {query.error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
      <p>{errors[query.error] ?? "The request could not be completed."}{query.code && <span className="ml-2 font-mono text-xs">Reference: {query.code}</span>}</p>
      {issues.length > 0 && <ul className="mt-2 list-disc pl-5">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
    </div>}
    <InternshipEditor catalog={catalog} initial={initial} internshipId={internshipId} verified={organization.verification_status === "verified"} />
  </DashboardShell>;
}
