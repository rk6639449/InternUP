import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { resolveSkillNames } from "../src/lib/skills/catalog.ts";

const project = "amocaeukstntldqamvrd";
const batch = "kasauti-phase-5";
const args = process.argv.slice(2);
const apply = args.includes("--confirm-hosted-matching-seed") && !args.includes("--dry-run");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!args.includes(`--project-ref=${project}`) || new URL(url ?? "https://invalid").origin !== `https://${project}.supabase.co` || !key) {
  throw new Error("Confirm InternUP with --project-ref and configure its server-only key.");
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const openings = JSON.parse(readFileSync(new URL("./demo-internship-openings.json", import.meta.url), "utf8"));
const focus = (numbers) => openings.filter((opening) => numbers.includes(opening.number));
const definitions = [
  { code: "full-stack", name: "Full-stack", roles: [5, 15], year: 3, hours: 35, weeks: 12, minimum: 6000, target: 15000, mode: "hybrid", district: "Gautam Buddha Nagar", degree: "Bachelor of Technology" },
  { code: "analytics", name: "Data Analytics", roles: [6, 5], year: 3, hours: 35, weeks: 8, minimum: 4000, target: 10000, mode: "remote", district: "Gautam Buddha Nagar", degree: "Bachelor of Science" },
  { code: "accounts", name: "Accounts", roles: [1, 2, 6], year: 2, hours: 25, weeks: 8, minimum: 3000, target: 5000, mode: "onsite", district: "Kanpur", degree: "Bachelor of Commerce" },
  { code: "content", name: "Content Production", roles: [3, 4, 14], year: 2, hours: 22, weeks: 6, minimum: 3000, target: 6500, mode: "remote", district: "Prayagraj", degree: "Bachelor of Arts" },
  { code: "design", name: "UI and UX", roles: [7, 3, 5], year: 3, hours: 35, weeks: 6, minimum: 4000, target: 8000, mode: "remote", district: "Lucknow", degree: "Bachelor of Technology" },
  { code: "agriculture", name: "Agriculture", roles: [10, 11], year: 3, hours: 30, weeks: 6, minimum: 3000, target: 5000, mode: "onsite", district: "Barabanki", degree: "Bachelor of Science" },
  { code: "mechanical", name: "Mechanical Engineering", roles: [8, 9], year: 3, hours: 32, weeks: 8, minimum: 5000, target: 7500, mode: "onsite", district: "Moradabad", degree: "Bachelor of Technology" },
  { code: "beginner", name: "First Internship", roles: [12], year: 2, hours: 24, weeks: 4, minimum: 0, target: null, mode: "onsite", district: "Sitapur", degree: "Bachelor of Arts" },
  { code: "limited-hours", name: "Limited Availability", roles: [1, 2], year: 2, hours: 12, weeks: 4, minimum: 0, target: 3000, mode: "onsite", district: "Lucknow", degree: "Bachelor of Business Administration" },
  { code: "high-stipend", name: "High Stipend Floor", roles: [5, 15], year: 4, hours: 40, weeks: 12, minimum: 25000, target: 30000, mode: "hybrid", district: "Lucknow", degree: "Bachelor of Technology" },
];
function read(result, operation) {
  if (result.error) throw new Error(`${operation} failed (${result.error.code ?? result.error.status ?? "unknown"})`);
  return result.data;
}
const [termRows, categories, skills, aliases, programRows, collegeRows] = await Promise.all([
  db.from("internship_terms_versions").select("id,internship_id,joining_date,end_date_exclusive").eq("additional_terms->>demoSeed", "kasauti-phase-4-3"),
  db.from("skill_categories").select("id,name").eq("is_active", true),
  db.from("skills").select("id,name,category_id").eq("is_active", true),
  db.from("skill_aliases").select("skill_id,alias_text"),
  db.from("academic_programs").select("id,name,college_id").eq("is_active", true).order("id"),
  db.from("colleges").select("id,university_id").eq("is_active", true),
]);
const termData = read(termRows, "Read demo opening terms");
const live = read(await db.from("internships").select("current_terms_version_id").eq("status", "published").in("id", termData.map((row) => row.internship_id)), "Read published demo openings");
const current = new Set(live.map((row) => row.current_terms_version_id));
const liveTerms = termData.filter((term) => current.has(term.id) && term.joining_date && term.end_date_exclusive);
if (liveTerms.length !== 15) throw new Error("Expected the 15 published Phase 4.3 openings");
const dates = liveTerms.map((row) => row.joining_date).sort();
const endDate = liveTerms.map((row) => row.end_date_exclusive).sort().at(-1);
const startDate = dates[0];

const categoryData = read(categories, "Read active categories");
const categoryIds = new Map(categoryData.map(({ name, id }) => [name, id]));
const activeIds = new Set(categoryIds.values());
const alternate = read(aliases, "Read aliases");
const catalog = read(skills, "Read canonical skills").filter((skill) => activeIds.has(skill.category_id))
  .map((skill) => ({ ...skill, aliases: alternate.filter((alias) => alias.skill_id === skill.id).map((alias) => alias.alias_text) }));
const programs = read(programRows, "Read demo programs");
const colleges = read(collegeRows, "Read demo colleges");
const plan = definitions.map((student) => {
  const roles = focus(student.roles);
  const ids = [...new Set(roles.flatMap((role) => role.categoryNames))].map((name) => categoryIds.get(name));
  const { ids: claims, unmatched } = resolveSkillNames(catalog, roles.flatMap((role) => role.requiredSkills));
  const program = programs.find((row) => row.name === student.degree);
  const college = colleges.find((row) => row.id === program?.college_id);
  if (unmatched.length || ids.some((id) => !id) || !program || !college) throw new Error(`Fixture inputs could not be mapped for ${student.code}`);
  return { ...student, categoryIds: ids, claims, program, college, email: `${batch}-${student.code}@kasauti.test` };
});
console.log(JSON.stringify({ project, apply, fixtures: plan.length, startDate, endDate }));
if (!apply) process.exit(0);

async function ensureMissing(table, values, keyName) {
  if (!Array.isArray(values) || values.length) {
    read(await db.from(table).upsert(values, { onConflict: keyName, ignoreDuplicates: true }), `Insert fixture ${table}`);
  }
}
const users = [];
for (let page = 1; ; page++) {
  const batch = read(await db.auth.admin.listUsers({ page, perPage: 1000 }), "Read synthetic account reservations");
  users.push(...batch.users);
  if (batch.users.length < 1000) break;
}
let created = 0;
for (const fixture of plan) {
  let user = users.find((item) => item.email === fixture.email);
  if (user && (user.app_metadata?.matching_seed !== batch || user.app_metadata?.fixture_key !== fixture.code)) {
    throw new Error(`Refusing to modify an account outside the synthetic batch (${fixture.code})`);
  }
  if (!user) {
    const result = read(await db.auth.admin.createUser({
      email: fixture.email, email_confirm: true, password: randomBytes(32).toString("base64url") + "aA0!",
      user_metadata: { full_name: `Demo Student · ${fixture.name}`, synthetic_demo: true },
      app_metadata: { matching_seed: batch, fixture_key: fixture.code },
    }), "Create synthetic student");
    user = result.user;
    created++;
  }
  const profile = read(await db.from("profiles").select("role,account_status,onboarding_completed").eq("id", user.id).single(), "Inspect synthetic student");
  if (profile.role !== "student" || profile.account_status !== "active") throw new Error(`Fixture role or status changed (${fixture.code})`);
  if (profile.onboarding_completed) {
    console.log(`Preserved completed fixture ${fixture.code}`);
    continue;
  }
  await ensureMissing("student_profiles", {
    profile_id: user.id, visibility_enabled: true, academic_year: fixture.year, home_district: fixture.district,
    university_id: fixture.college.university_id, college_id: fixture.college.id, academic_program_id: fixture.program.id,
  }, "profile_id");
  await ensureMissing("student_availability", {
    student_profile_id: user.id, starts_on: startDate, ends_on_exclusive: endDate, max_weekly_hours: fixture.hours,
  }, "student_profile_id,starts_on,ends_on_exclusive");
  await ensureMissing("student_preferences", {
    student_profile_id: user.id, preferred_work_modes: [fixture.mode],
    acceptable_work_modes: fixture.code === "beginner" ? ["onsite"] : ["onsite", "hybrid", "remote"],
    preferred_districts: [fixture.district], minimum_stipend_paise: fixture.minimum * 100,
    target_stipend_paise: fixture.target === null ? null : fixture.target * 100, stipend_basis: "month",
    preferred_duration_weeks: fixture.weeks, maximum_weekly_hours: fixture.hours,
    ppo_preference: fixture.code === "full-stack" ? "preferred" : "indifferent",
  }, "student_profile_id");
  await ensureMissing("student_interests", fixture.categoryIds.map((id) => {
    const name = categoryData.find((row) => row.id === id).name;
    return { student_profile_id: user.id, interest_key: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), skill_category_id: id };
  }), "student_profile_id,interest_key");
  await ensureMissing("student_skills", fixture.claims.map((id) => ({ student_profile_id: user.id, skill_id: id })), "student_profile_id,skill_id");
  read(await db.from("profiles").update({ onboarding_completed: true }).eq("id", user.id), "Complete synthetic onboarding");
  console.log(`Ready: ${fixture.code}, ${fixture.claims.length} declared skills`);
}
console.log(JSON.stringify({ created, fixtures: plan.length }));
