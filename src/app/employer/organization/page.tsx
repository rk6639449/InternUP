import Link from "next/link";
import { redirect } from "next/navigation";
import { employerProfileUpdateAction, employerSubmitVerificationAction } from "@/app/actions";
import { DashboardShell, PageHeading, StatusBadge } from "@/components/dashboard-shell";
import { createClient } from "@/lib/supabase/server";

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

function masked(value: string | null) {
  if (!value) return "Not provided";
  return value.length <= 6 ? "••••" : `${value.slice(0, 3)}${"•".repeat(Math.min(8, value.length - 6))}${value.slice(-3)}`;
}

export default async function OrganizationPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string; submitted?: string; pending?: string; verified?: string }> }) {
  const query = await searchParams;
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await s.from("profiles").select("full_name,role,account_status").eq("id", user.id).maybeSingle();
  if (!profile || profile.role !== "employer" || profile.account_status !== "active") redirect("/restricted");
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle();
  if (!membership) redirect("/employer/onboarding");
  const [{ data: organization }, { data: verification }] = await Promise.all([
    s.from("employer_profiles").select("organization_name,organization_type,industry,district,city,description,website_url,verification_status").eq("id", membership.employer_profile_id).maybeSingle(),
    s.from("employer_verifications").select("gstin,udyam_registration,evidence_references,review_status,review_reason,created_at").eq("employer_profile_id", membership.employer_profile_id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (!organization) redirect("/restricted");
  const verificationPending = verification?.review_status === "pending" || verification?.review_status === "under_review";

  return <DashboardShell name={profile.full_name} role="Employer" items={nav} activeHref="/employer/organization">
    <PageHeading eyebrow="Employer workspace" title="Organization profile" description="Keep your organization details current and send verification information for Kasauti review." />
    {query.saved && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Organization profile saved.</p>}
    {query.submitted && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Verification details submitted. Your organization remains pending until a reviewer decides.</p>}
    {query.pending && <p role="status" className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">A verification request is already waiting for review.</p>}
    {query.verified && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Your organization is verified.</p>}
    {query.error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{query.error === "verification" ? "Enter a valid GSTIN, Udyam registration, or one or more evidence URLs." : "Could not save the profile. Check the fields and try again."}</p>}

    <div className="grid gap-5 xl:grid-cols-[1.1fr_.9fr]">
      <form action={employerProfileUpdateAction} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Organization details</h2>
        <label className="text-sm font-medium">Organization name<input name="organizationName" defaultValue={organization.organization_name} required minLength={2} maxLength={200} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
        <label className="text-sm font-medium">Organization type<select name="organizationType" defaultValue={organization.organization_type} disabled className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-normal">{["company", "startup", "msme", "nonprofit", "public_sector"].map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select><span className="mt-1 block text-xs text-slate-500">Organization type changes require a review request.</span></label>
        <label className="text-sm font-medium">Industry<input name="industry" defaultValue={organization.industry} required minLength={2} maxLength={100} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">District<input name="district" defaultValue={organization.district ?? ""} required minLength={2} maxLength={100} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label><label className="text-sm font-medium">City<input name="city" defaultValue={organization.city ?? ""} maxLength={100} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label></div>
        <label className="text-sm font-medium">Website<input name="websiteUrl" type="url" defaultValue={organization.website_url ?? ""} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
        <label className="text-sm font-medium">Description<textarea name="description" defaultValue={organization.description ?? ""} rows={4} maxLength={5000} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
        <button className="justify-self-start rounded-xl bg-emerald-900 px-5 py-3 font-semibold text-white">Save organization</button>
      </form>

      <section className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Verification</h2><StatusBadge value={organization.verification_status} /></div>
          <p className="mt-3 text-sm leading-6 text-slate-600">A Kasauti admin checks the organization information. Only verified organizations can publish internships.</p>
          {verification && <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm"><p><span className="text-slate-500">Latest request:</span> {new Date(verification.created_at).toLocaleDateString("en-IN")}</p><p className="mt-2"><span className="text-slate-500">GSTIN:</span> {masked(verification.gstin)}</p><p className="mt-1"><span className="text-slate-500">Udyam:</span> {masked(verification.udyam_registration)}</p><p className="mt-2"><span className="text-slate-500">Review:</span> <StatusBadge value={verification.review_status} /></p>{verification.review_reason && <p className="mt-3 rounded-lg border border-rose-100 bg-white p-3 text-rose-800">Reviewer note: {verification.review_reason}</p>}</div>}
        </div>
        {!verificationPending && organization.verification_status !== "verified" && <form action={employerSubmitVerificationAction} className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div><h3 className="font-semibold">Submit verification details</h3><p className="mt-1 text-sm text-slate-500">Provide at least one valid identifier or evidence link. Values are visible only to your organization and Kasauti admins.</p></div>
          <label className="text-sm font-medium">GSTIN<input name="gstin" defaultValue={verification?.gstin ?? ""} minLength={15} maxLength={15} autoCapitalize="characters" className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
          <label className="text-sm font-medium">Udyam registration<input name="udyamRegistration" defaultValue={verification?.udyam_registration ?? ""} maxLength={32} className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
          <label className="text-sm font-medium">Evidence URLs (optional)<textarea name="evidenceReferences" defaultValue={verification?.evidence_references?.join("\n") ?? ""} rows={3} placeholder="https://… (one link per line)" className="mt-1 block w-full rounded-lg border border-slate-300 p-3 font-normal" /></label>
          <button className="justify-self-start rounded-xl border border-emerald-800 px-5 py-3 font-semibold text-emerald-900">Send for verification</button>
        </form>}
        {verificationPending && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Your request is awaiting admin review. You can keep saving drafts in the meantime.</p>}
        <Link href="/employer/post-internship" className="inline-flex text-sm font-semibold text-emerald-800">Create or continue an internship draft →</Link>
      </section>
    </div>
  </DashboardShell>;
}
