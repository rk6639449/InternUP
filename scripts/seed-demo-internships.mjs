import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { resolveSkillNames } from "../src/lib/skills/catalog.ts";
import { validatePakkaTerms } from "../src/lib/internships/pakka-terms.ts";

const project = "amocaeukstntldqamvrd";
const batch = "kasauti-phase-4-3";
const reviewReason = "Hackathon demonstration approval for a synthetic organization. No GSTIN, Udyam or government verification.";
const demoDisclosure = "Synthetic hackathon demo. This opening is for demonstration only.";
const args = process.argv.slice(2);
const apply = args.includes("--confirm-hosted-demo-seed") && !args.includes("--dry-run");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!args.includes(`--project-ref=${project}`) || new URL(url ?? "https://invalid").origin !== `https://${project}.supabase.co` || !serviceKey || !publicKey) {
  throw new Error("Confirm the InternUP project with --project-ref and configure its server and publishable keys.");
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(url, serviceKey, options);
const manifest = JSON.parse(readFileSync(new URL("./demo-internship-openings.json", import.meta.url), "utf8"));

function checked(result, action) {
  if (result.error) throw new Error(`${action} failed (${result.error.code ?? result.error.status ?? "unknown"})`);
  return result.data;
}

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function stableId(group, number) {
  return `43${group}00000-0000-4000-8000-${String(number).padStart(12, "0")}`;
}

function datePlusDays(timestamp, days) {
  const date = new Date(timestamp);
  const localDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
  const day = new Date(`${localDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

const [categoryResult, skillResult, aliasResult] = await Promise.all([
  db.from("skill_categories").select("id,name").eq("is_active", true),
  db.from("skills").select("id,name,category_id").eq("is_active", true),
  db.from("skill_aliases").select("skill_id,alias_text"),
]);
const categories = new Map(checked(categoryResult, "Read categories").map(({ id, name }) => [name, id]));
const activeCategoryIds = new Set(categories.values());
const aliases = checked(aliasResult, "Read aliases");
const catalog = checked(skillResult, "Read skills")
  .filter((skill) => activeCategoryIds.has(skill.category_id))
  .map((skill) => ({ ...skill, aliases: aliases.filter((alias) => alias.skill_id === skill.id).map((alias) => alias.alias_text) }));

const plan = manifest.map((opening) => {
  const required = resolveSkillNames(catalog, opening.requiredSkills);
  const preferred = resolveSkillNames(catalog, opening.preferredSkills);
  const unresolved = [...required.unmatched, ...preferred.unmatched, ...opening.categoryNames.filter((name) => !categories.has(name))];
  requireCondition(!unresolved.length, `Opening ${opening.number}: unresolved catalog entries: ${unresolved.join(", ")}`);
  requireCondition(
    Number.isInteger(opening.weeks) && opening.weeks >= 1 && opening.weeks <= 104 &&
    Number.isInteger(opening.hours) && opening.hours >= 1 && opening.hours <= 168 &&
    opening.joiningOffset > 0 && opening.mentorRole && opening.description.length >= 20 &&
    opening.responsibilities.length && opening.objectives.length,
    `Opening ${opening.number} has incomplete fixed terms`,
  );
  return {
    ...opening,
    slug: `kasauti-phase-4-3-demo-${String(opening.number).padStart(2, "0")}`,
    employerId: stableId(1, opening.number),
    internshipId: stableId(2, opening.number),
    verificationId: stableId(3, opening.number),
    categoryIds: opening.categoryNames.map((name) => categories.get(name)),
    required: required.ids,
    preferred: preferred.ids,
  };
});

function assertTotals(rows) {
  requireCondition(rows.length === 15 && rows.reduce((total, row) => total + row.positions, 0) === 38, "Expected 15 openings and 38 seats");
  requireCondition(rows.filter((row) => row.stipendRupees > 0).length === 14, "Expected 14 paid openings");
  for (const [mode, expected] of [["onsite", 8], ["remote", 4], ["hybrid", 3]]) {
    requireCondition(rows.filter((row) => row.workMode === mode).length === expected, `Unexpected ${mode} count`);
  }
}
assertTotals(plan);
requireCondition(new Set(plan.map((opening) => opening.internshipId)).size === 15, "Duplicate opening identifiers");

const existing = checked(await db.from("internships")
  .select("id,employer_profile_id,status,current_terms_version_id,created_at,available_positions,shortlist_quota")
  .in("id", plan.map((opening) => opening.internshipId)), "Read existing seed internships");
const existingById = new Map(existing.map((row) => [row.id, row]));
console.log(JSON.stringify({
  project, mode: apply ? "apply" : "dry-run",
  toCreate: plan.length - existing.length,
  existing: existing.length,
  published: existing.filter((row) => row.status === "published").length,
  categoryCount: new Set(plan.flatMap((opening) => opening.categoryIds)).size,
  skillCount: new Set(plan.flatMap((opening) => [...opening.required, ...opening.preferred])).size,
}));
if (!apply) {
  for (const opening of plan) {
    console.log(`${opening.number}. ${opening.title} | ${opening.employer} | ${existingById.get(opening.internshipId)?.status ?? "new"} | ${[...opening.required, ...opening.preferred].join(", ")}`);
  }
  process.exit(0);
}

async function listUsers() {
  const users = [];
  for (let page = 1; ; page++) {
    const result = checked(await db.auth.admin.listUsers({ page, perPage: 1000 }), "Read Auth accounts");
    users.push(...result.users);
    if (result.users.length < 1000) return users;
  }
}

const users = await listUsers();
async function seedUser(key, fullName) {
  const email = `${batch}-${key}@kasauti.test`;
  const found = users.find((user) => user.email === email);
  if (found) {
    requireCondition(found.app_metadata?.demo_seed === batch && found.app_metadata?.demo_key === key,
      `Reserved demo account collision (${key})`);
    return found;
  }
  const result = checked(await db.auth.admin.createUser({
    email, password: randomBytes(32).toString("base64url") + "aA0!",
    email_confirm: true, user_metadata: { full_name: fullName, synthetic_demo: true },
    app_metadata: { demo_seed: batch, demo_key: key },
  }), `Create demo Auth account ${key}`);
  users.push(result.user);
  return result.user;
}

async function asUser(user) {
  // Admin link generation yields a short-lived token without sending email.
  const link = checked(await db.auth.admin.generateLink({ type: "magiclink", email: user.email }), "Generate seed session");
  const client = createClient(url, publicKey, options);
  const data = checked(await client.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" }), "Open seed session");
  requireCondition(data.user?.id === user.id, "Seed session identity mismatch");
  return client;
}

async function insertMissing(table, row, conflict = "id") {
  checked(await db.from(table).upsert(row, { onConflict: conflict, ignoreDuplicates: true }), `Insert seed row into ${table}`);
}

async function verifyEmployer(opening, owner, reviewerClient) {
  await insertMissing("employer_verifications", {
    id: opening.verificationId, employer_profile_id: opening.employerId, submitted_by: owner.id,
  });
  const review = checked(await db.from("employer_verifications")
    .select("employer_profile_id,submitted_by,review_status,review_reason,gstin,udyam_registration,evidence_references")
    .eq("id", opening.verificationId).single(), "Inspect demo verification");
  requireCondition(
    review.employer_profile_id === opening.employerId && review.submitted_by === owner.id &&
    !review.gstin && !review.udyam_registration && !review.evidence_references.length,
    `Unexpected verification record for ${opening.employer}`,
  );
  if (review.review_status === "pending") {
    checked(await reviewerClient.rpc("admin_review_employer_verification", {
      p_verification_id: opening.verificationId, p_decision: "verified", p_reason: reviewReason,
    }), "Approve synthetic verification");
  } else {
    requireCondition(review.review_status === "verified" && review.review_reason === reviewReason,
      `The verification for ${opening.employer} has been changed. Review it before continuing.`);
  }
}

function buildTerms(opening, createdAt) {
  const joiningDate = datePlusDays(createdAt, opening.joiningOffset);
  const paid = opening.stipendRupees > 0;
  const ppo = opening.ppoCriteria ? "case_by_case" : "not_available";
  const totalHours = opening.weeks * opening.hours;
  const description = `${opening.description}\n\n${demoDisclosure}\nNo application fees, security deposits, or mandatory paid training.`;
  const additionalTerms = { demoSeed: batch, demoOpening: opening.number, programGuidance: opening.programGuidance };
  const findings = validatePakkaTerms({
    description, responsibilities: opening.responsibilities, additionalTerms,
    joiningDate, durationWeeks: opening.weeks, hoursPerWeek: opening.hours,
    paidStatus: paid ? "paid" : "unpaid", stipendPaise: opening.stipendRupees * 100, ppo, ppoConditions: opening.ppoCriteria,
  });
  requireCondition(findings.every((finding) => finding.severity === "notice"), `Pakka Terms rejected opening ${opening.number}`);
  return {
    title: opening.title, description, responsibilities: opening.responsibilities, learning_objectives: opening.objectives,
    mentor_role: opening.mentorRole, work_mode: opening.workMode, district: opening.district, city: opening.city,
    available_positions: opening.positions,
    eligible_academic_years: [2, 3, 4, 5, 6, 7, 8].filter((year) => year >= opening.minimumYear),
    earliest_start_date: joiningDate, latest_start_date: joiningDate,
    min_duration_weeks: opening.weeks, preferred_duration_weeks: opening.weeks, max_duration_weeks: opening.weeks,
    min_weekly_hours: opening.hours, preferred_weekly_hours: opening.hours, max_weekly_hours: opening.hours,
    min_total_hours: totalHours, max_total_hours: totalHours,
    paid_status: paid ? "paid" : "unpaid", guaranteed_stipend_paise: opening.stipendRupees * 100,
    stipend_basis: paid ? "month" : null, stipend_frequency: paid ? "monthly" : null, ppo, ppo_conditions: opening.ppoCriteria,
    required_skill_ids: opening.required, trainable_skill_ids: opening.preferred,
    skill_category_ids: opening.categoryIds, additional_terms: additionalTerms,
  };
}

async function seedOpening(opening, reviewerClient) {
  const old = existingById.get(opening.internshipId);
  if (old) {
    requireCondition(old.employer_profile_id === opening.employerId, "Reserved internship ID collision");
    if (old.current_terms_version_id || old.status !== "draft") {
      console.log(`Preserved ${opening.title} (${old.status})`);
      return old;
    }
  }
  const owner = await seedUser(`owner-${opening.number}`, `Demo employer operator ${opening.number}`);
  checked(await db.from("profiles").update({ role: "employer", onboarding_completed: true }).eq("id", owner.id), "Enable synthetic employer profile");

  await insertMissing("employer_profiles", {
    id: opening.employerId, slug: opening.slug, organization_name: opening.employer,
    industry: opening.industry, organization_type: opening.organizationType,
    city: opening.city, district: opening.district, description: demoDisclosure,
  });
  const organization = checked(await db.from("employer_profiles").select("slug,verification_status")
    .eq("id", opening.employerId).single(), "Inspect seed employer");
  requireCondition(organization.slug === opening.slug && ["pending", "verified"].includes(organization.verification_status),
    `Reserved employer changed or collided (${opening.slug})`);

  await insertMissing("employer_memberships", {
    employer_profile_id: opening.employerId, user_id: owner.id, membership_role: "owner",
  }, "employer_profile_id,user_id");
  const membership = checked(await db.from("employer_memberships").select("employer_profile_id,membership_role,is_active")
    .eq("user_id", owner.id).eq("is_active", true), "Inspect demo owner membership");
  requireCondition(membership.length === 1 && membership[0].employer_profile_id === opening.employerId &&
    membership[0].membership_role === "owner", `Unexpected membership for ${opening.employer}`);

  await verifyEmployer(opening, owner, reviewerClient);
  // Reserving only a draft ID makes retries safe. The employer RPC writes and
  // validates all terms and is the only path here that changes publication status.
  await insertMissing("internships", { id: opening.internshipId, employer_profile_id: opening.employerId, available_positions: opening.positions });
  const internship = checked(await db.from("internships").select("created_at,employer_profile_id,status,current_terms_version_id,available_positions,shortlist_quota")
    .eq("id", opening.internshipId).single(), "Inspect reserved draft");
  requireCondition(internship.employer_profile_id === opening.employerId && internship.status === "draft" &&
    !internship.current_terms_version_id && internship.available_positions === opening.positions && internship.shortlist_quota === 10,
    `Reserved draft has been edited for ${opening.title}`);

  const terms = buildTerms(opening, internship.created_at);
  const marker = { demoSeed: batch, demoOpening: opening.number };
  const draft = checked(await db.from("internship_drafts").select("content")
    .eq("internship_id", opening.internshipId).maybeSingle(), "Check existing seed draft");
  requireCondition(!draft || (Object.keys(draft.content).length === 2 &&
    draft.content.demoSeed === marker.demoSeed && draft.content.demoOpening === marker.demoOpening),
    `Existing demo draft was edited for ${opening.title}`);

  const client = await asUser(owner);
  try {
    checked(await client.rpc("save_internship_draft", {
      p_internship_id: opening.internshipId, p_available_positions: opening.positions,
      p_shortlist_quota: 10, p_content: marker,
    }), "Save synthetic draft");
    const versionId = checked(await client.rpc("publish_internship_draft", {
      p_internship_id: opening.internshipId, p_terms: terms,
    }), "Publish via employer workflow");
    console.log(`Published ${opening.title} (${opening.internshipId}, terms ${versionId})`);
  } finally {
    await client.auth.signOut({ scope: "local" });
  }
}

const unfinished = plan.filter((opening) => {
  const row = existingById.get(opening.internshipId);
  return !row || (!row.current_terms_version_id && row.status === "draft");
});
if (unfinished.length) {
  const reviewer = await seedUser("reviewer", "Demo verification operator");
  let reviewerClient;
  try {
    checked(await db.from("profiles").update({ role: "platform_admin", account_status: "active" }).eq("id", reviewer.id),
      "Enable demo-only verification operator");
    reviewerClient = await asUser(reviewer);
    for (const opening of unfinished) await seedOpening(opening, reviewerClient);
  } finally {
    checked(await db.from("profiles").update({ role: "student", account_status: "suspended" }).eq("id", reviewer.id),
      "Disable demo verification operator");
    if (reviewerClient) await reviewerClient.auth.signOut({ scope: "local" });
  }
}

async function verifyStudentVisibility() {
  const testStudent = users.find((user) => user.email === "student01@kasauti.test" && user.user_metadata?.synthetic_demo === true);
  requireCondition(testStudent, "Existing synthetic student is needed for visibility verification");
  const student = await asUser(testStudent);
  try {
    const ids = plan.map((opening) => opening.internshipId);
    const employerIds = plan.map((opening) => opening.employerId);
    const [internships, organizations, privateReviews, privateMemberships] = await Promise.all([
      student.from("internships").select("id,employer_profile_id,available_positions,current_terms_version_id,created_at")
        .eq("status", "published").in("id", ids),
      student.from("employer_profiles").select("id,organization_name,verification_status").in("id", employerIds),
      student.from("employer_verifications").select("id").in("employer_profile_id", employerIds),
      student.from("employer_memberships").select("id").in("employer_profile_id", employerIds),
    ]);
    const postings = checked(internships, "Read published opportunities as a student");
    requireCondition(postings.length === 15 && checked(organizations, "Read demo employers").filter(
      (organization) => organization.verification_status === "verified" && organization.organization_name.includes("(Demo)"),
    ).length === 15, "Expected 15 student-visible demo employers and openings");
    requireCondition(!checked(privateReviews, "Check verification privacy").length &&
      !checked(privateMemberships, "Check membership privacy").length, "Student can see private employer records");

    const versions = postings.map((row) => row.current_terms_version_id);
    const [terms, links, skills] = await Promise.all([
      student.from("internship_terms_versions").select("*").in("id", versions),
      student.from("internship_term_categories").select("*").in("internship_terms_version_id", versions),
      student.from("internship_skill_requirements").select("*").in("internship_terms_version_id", versions),
    ]);
    const termsById = new Map(checked(terms, "Read published terms").map((row) => [row.id, row]));
    const categoryLinks = checked(links, "Read published category links");
    const skillLinks = checked(skills, "Read published canonical skills");
    function sameSet(left, right) {
      return JSON.stringify([...left].sort()) === JSON.stringify([...right].sort());
    }
    assertTotals(postings.map((posting) => {
      const source = plan.find((opening) => opening.internshipId === posting.id);
      const term = termsById.get(posting.current_terms_version_id);
      requireCondition(term?.additional_terms?.demoSeed === batch && term.title === source.title &&
        term.internship_id === posting.id && term.mentor_role === source.mentorRole && term.student_charges_paise === 0 &&
        term.responsibilities.length && term.learning_objectives.length && term.work_mode === source.workMode &&
        term.joining_date === datePlusDays(posting.created_at, source.joiningOffset) &&
        term.duration_weeks === source.weeks && term.hours_per_week === source.hours &&
        term.total_internship_hours === source.weeks * source.hours &&
        term.end_date_exclusive === datePlusDays(`${term.joining_date}T00:00:00Z`, source.weeks * 7) &&
        term.guaranteed_stipend_paise === source.stipendRupees * 100 &&
        term.paid_status === (source.stipendRupees ? "paid" : "unpaid") &&
        (!source.stipendRupees || (term.stipend_basis === "month" && term.stipend_frequency === "monthly")) &&
        Math.min(...term.eligible_academic_years) === source.minimumYear && term.ppo_conditions === source.ppoCriteria,
        `Unexpected terms for ${source.title}`);
      requireCondition(sameSet(categoryLinks.filter((row) => row.internship_terms_version_id === term.id).map((row) => row.skill_category_id),
        source.categoryIds), `Category mapping failed for ${source.title}`);
      const requirements = skillLinks.filter((row) => row.internship_terms_version_id === term.id);
      requireCondition(sameSet(requirements.filter((row) => row.is_required).map((row) => row.skill_id), source.required) &&
        sameSet(requirements.filter((row) => !row.is_required).map((row) => row.skill_id), source.preferred),
        `Skill mapping failed for ${source.title}`);
      return { positions: posting.available_positions, stipendRupees: term.guaranteed_stipend_paise / 100, workMode: term.work_mode };
    }));
    console.log("Verified as a student: 15 published demo openings, 38 seats, 14 paid, 1 unpaid, 8 on-site, 4 remote, 3 hybrid. Private employer reviews and memberships are hidden.");
  } finally {
    await student.auth.signOut({ scope: "local" });
  }
}
await verifyStudentVisibility();
