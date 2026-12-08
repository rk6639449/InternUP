import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const ref = "amocaeukstntldqamvrd";
if (!process.argv.includes(`--project-ref=${ref}`) || !process.argv.includes("--confirm-synthetic-demo-seed")) {
  throw new Error(`Pass --project-ref=${ref} --confirm-synthetic-demo-seed to seed the confirmed project.`);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || new URL(url).hostname !== `${ref}.supabase.co` || !serviceKey) throw new Error("Project URL or server-only service key does not match the confirmed project.");
const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

async function insertMissing(table, rows, key = "id") {
  if (!rows.length) return;
  const { error } = await db.from(table).upsert(rows, { onConflict: key, ignoreDuplicates: true });
  if (error) throw new Error(`${table} insert failed (${error.code}): ${error.message}`);
}
async function ensureSyntheticUser(email, fullName) {
  const { data: page, error } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`Auth preflight failed (${error.status}).`);
  const found = page.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (found) {
    if (found.user_metadata?.synthetic_demo !== true) throw new Error(`Refusing to modify non-synthetic account ${email}.`);
    return found.id;
  }
  const password = `Mock-only-${randomBytes(24).toString("hex")}!`;
  const { data, error: createError } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, synthetic_demo: true } });
  if (createError) throw new Error(`Synthetic Auth account creation failed (${createError.status}).`);
  return data.user.id;
}

const students = await Promise.all([
  ensureSyntheticUser("student01@kasauti.test", "Synthetic Student One"),
  ensureSyntheticUser("student02@kasauti.test", "Synthetic Student Two"),
  ensureSyntheticUser("student03@kasauti.test", "Synthetic Student Three"),
]);
const recruiters = await Promise.all([
  ensureSyntheticUser("recruiter01@kasauti.test", "Synthetic Recruiter One"),
  ensureSyntheticUser("recruiter02@kasauti.test", "Synthetic Recruiter Two"),
]);

await insertMissing("profiles", [
  ...students.map((id, i) => ({ id, full_name: `Synthetic Student ${["One", "Two", "Three"][i]}`, role: "student", onboarding_completed: true })),
  ...recruiters.map((id, i) => ({ id, full_name: `Synthetic Recruiter ${i + 1}`, role: "student", onboarding_completed: true })),
]);
const uni = ["10000000-0000-4000-8000-000000000001", "10000000-0000-4000-8000-000000000002", "10000000-0000-4000-8000-000000000003"];
const college = ["11000000-0000-4000-8000-000000000001", "11000000-0000-4000-8000-000000000002", "11000000-0000-4000-8000-000000000003", "11000000-0000-4000-8000-000000000004", "11000000-0000-4000-8000-000000000005"];
const program = ["12000000-0000-4000-8000-000000000001", "12000000-0000-4000-8000-000000000002", "12000000-0000-4000-8000-000000000003", "12000000-0000-4000-8000-000000000004", "12000000-0000-4000-8000-000000000005"];
const categories = ["20000000-0000-4000-8000-000000000001", "20000000-0000-4000-8000-000000000002"];
const skills = ["mock.spreadsheets", "mock.communication", "mock.research", "mock.operations"];
const employers = ["30000000-0000-4000-8000-000000000001", "30000000-0000-4000-8000-000000000002"];
const internships = ["31000000-0000-4000-8000-000000000001", "31000000-0000-4000-8000-000000000002"];
const terms = ["32000000-0000-4000-8000-000000000001", "32000000-0000-4000-8000-000000000002"];
const matches = ["33000000-0000-4000-8000-000000000001", "33000000-0000-4000-8000-000000000002"];
const offers = ["34000000-0000-4000-8000-000000000001", "34000000-0000-4000-8000-000000000002"];

await insertMissing("academic_calendars", college.map((college_id, i) => ({ id: `13000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, college_id, academic_program_id: program[i], academic_year: 2, semester: 4, starts_on: "2027-01-01", ends_on_exclusive: "2027-06-01" })));
await insertMissing("academic_requirements", program.map((academic_program_id, i) => ({ id: `14000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, academic_program_id, academic_year: 2, semester: 4, required_internship_hours: 120, internship_credit_required: i % 2 === 0, approved_internship_categories: ["business", "research"] })));
await insertMissing("academic_blackout_periods", college.map((_, i) => ({ id: `15000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, academic_calendar_id: `13000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, starts_on: "2027-04-01", ends_on_exclusive: "2027-04-15", reason_category: "exams", label: "Synthetic examination window" })));
await insertMissing("skill_categories", [
  { id: categories[0], slug: "synthetic-foundations", name: "Synthetic Foundations", description: "Mock skills for demo records." },
  { id: categories[1], slug: "synthetic-workplace", name: "Synthetic Workplace", description: "Mock skills for demo records." },
]);
await insertMissing("skills", skills.map((id, i) => ({ id, category_id: categories[i % 2], name: ["Mock spreadsheets", "Mock communication", "Mock research", "Mock operations"][i], description: "Synthetic demo skill; not a verified credential." })));
await insertMissing("skill_aliases", skills.map((skill_id, i) => ({ id: `21000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, skill_id, alias_text: `Synthetic alias ${i + 1}`, language_code: "en" })));

const studentProfiles = students.map((profile_id, i) => ({ profile_id, university_id: [uni[0], uni[1], uni[1]][i], college_id: college[i], academic_program_id: program[i], academic_year: 2 + (i % 2), semester: 4 + (i % 2), home_district: ["Gorakhpur", "Lucknow", "Jhansi"][i], enrollment_status: "unverified", visibility_enabled: true }));
await insertMissing("student_profiles", studentProfiles, "profile_id");
await insertMissing("student_availability", students.map((student_profile_id, i) => ({ id: `22000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, student_profile_id, starts_on: "2027-05-01", ends_on_exclusive: "2027-07-01", max_weekly_hours: 20, preferred_weekly_hours: 15 })));
await insertMissing("student_preferences", students.map((student_profile_id, i) => ({ student_profile_id, preferred_work_modes: ["remote", "hybrid"], acceptable_work_modes: ["remote", "hybrid", "onsite"], preferred_districts: [["Lucknow", "Gorakhpur", "Jhansi"][i]], minimum_stipend_paise: 0, target_stipend_paise: 0, stipend_basis: "month", ppo_preference: "indifferent", preferred_duration_weeks: 6, preferred_weekly_hours: 15, maximum_weekly_hours: 20, required_academic_hours: 0, non_negotiable_requirements: { synthetic_demo: true } })), "student_profile_id");
await insertMissing("student_interests", students.map((student_profile_id, i) => ({ id: `23000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, student_profile_id, interest_key: ["synthetic-accounts", "synthetic-research", "synthetic-operations"][i], priority: 1 })));
await insertMissing("student_skills", students.flatMap((student_profile_id, i) => [{ student_profile_id, skill_id: skills[i], declared_level: "intermediate" }, { student_profile_id, skill_id: skills[(i + 1) % skills.length], declared_level: "beginner" }]), "student_profile_id,skill_id");

await insertMissing("employer_profiles", [
  { id: employers[0], slug: "synthetic-avadh-demo-employer", organization_name: "Synthetic Avadh Demo Employer", organization_type: "msme", industry: "Accounting", description: "Synthetic demo company; not a verified organization.", district: "Lucknow", city: "Lucknow", verification_status: "pending" },
  { id: employers[1], slug: "synthetic-nadi-demo-employer", organization_name: "Synthetic Nadi Demo Employer", organization_type: "startup", industry: "Digital research", description: "Synthetic demo company; not a verified organization.", district: "Varanasi", city: "Varanasi", verification_status: "pending" },
]);
await insertMissing("employer_memberships", recruiters.map((user_id, i) => ({ id: `35000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, employer_profile_id: employers[i], user_id, membership_role: "owner", is_active: true, granted_by: user_id })));
for (let i = 0; i < recruiters.length; i += 1) {
  const { error } = await db.from("profiles").update({ role: "employer" }).eq("id", recruiters[i]);
  if (error) throw new Error(`Synthetic recruiter role assignment failed (${error.code}).`);
}
await insertMissing("employer_verifications", recruiters.map((submitted_by, i) => ({ id: `36000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, employer_profile_id: employers[i], submitted_by, submitted_status: "pending", evidence_references: [], review_status: "pending" })));

await insertMissing("internships", internships.map((id, i) => ({ id, employer_profile_id: employers[i], status: "draft", available_positions: 2, shortlist_quota: 6 })));
await insertMissing("internship_terms_versions", [
  { id: terms[0], internship_id: internships[0], version_number: 1, title: "Synthetic bookkeeping internship", description: "A synthetic supervised internship fixture for bookkeeping and spreadsheet practice.", learning_objectives: ["Practice spreadsheet basics"], responsibilities: ["Review synthetic records with a mentor"], work_mode: "hybrid", district: "Lucknow", city: "Lucknow", eligible_academic_years: [2, 3, 4], earliest_start_date: "2027-05-01", latest_start_date: "2027-06-01", min_duration_weeks: 4, preferred_duration_weeks: 6, max_duration_weeks: 8, min_weekly_hours: 10, preferred_weekly_hours: 15, max_weekly_hours: 20, min_total_hours: 40, max_total_hours: 160, paid_status: "paid", guaranteed_stipend_paise: 300000, stipend_basis: "month", stipend_frequency: "monthly", ppo: "not_available" },
  { id: terms[1], internship_id: internships[1], version_number: 1, title: "Synthetic research internship", description: "A synthetic supervised internship fixture for public information research and clear writing.", learning_objectives: ["Practice source evaluation"], responsibilities: ["Summarize public research examples"], work_mode: "remote", district: "Varanasi", city: "Varanasi", eligible_academic_years: [2, 3, 4], earliest_start_date: "2027-05-01", latest_start_date: "2027-06-01", min_duration_weeks: 4, preferred_duration_weeks: 6, max_duration_weeks: 8, min_weekly_hours: 10, preferred_weekly_hours: 15, max_weekly_hours: 20, min_total_hours: 40, max_total_hours: 160, paid_status: "unpaid", guaranteed_stipend_paise: 0, stipend_basis: null, stipend_frequency: null, ppo: "not_available" },
]);
for (let i = 0; i < internships.length; i += 1) {
  const { error } = await db.from("internships").update({ current_terms_version_id: terms[i] }).eq("id", internships[i]);
  if (error) throw new Error(`Synthetic terms pointer update failed (${error.code}).`);
}
await insertMissing("internship_program_requirements", program.slice(0, 2).map((academic_program_id, i) => ({ internship_id: internships[i], academic_program_id })), "internship_id,academic_program_id");
await insertMissing("internship_skill_requirements", skills.slice(0, 2).map((skill_id, i) => ({ internship_terms_version_id: terms[i], skill_id, is_required: true, is_trainable: false, weight: 1 })), "internship_terms_version_id,skill_id");

const now = new Date().toISOString();
await insertMissing("match_results", students.slice(0, 2).map((student_profile_id, i) => ({ id: matches[i], student_profile_id, internship_id: internships[i], internship_terms_version_id: terms[i], student_satisfaction_score: 0.75, employer_suitability_score: 0.7, reciprocal_score: 0.72, eligibility: "eligible", failed_mandatory_constraints: [], matched_skill_ids: [skills[i]], explanation_components: { synthetic_demo: true }, algorithm_version: "synthetic-demo-v1", input_fingerprint: `synthetic-demo-match-${i + 1}-v1-abcdef`, calculated_at: now, is_current: true })));
await insertMissing("match_interests", students.slice(0, 2).map((student_profile_id, i) => ({ id: `37000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, student_profile_id, internship_id: internships[i], internship_terms_version_id: terms[i], student_interested_at: now, employer_interested_at: now })));
await insertMissing("shortlist_entries", students.slice(0, 2).map((student_profile_id, i) => ({ id: `38000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, internship_id: internships[i], student_profile_id, match_result_id: matches[i], pseudonymous_code: `S${String(i + 1).padStart(3, "0")}`, position: 1, status: "considering" })));
await insertMissing("internship_offers", students.slice(0, 2).map((student_profile_id, i) => ({ id: offers[i], student_profile_id, internship_id: internships[i], internship_terms_version_id: terms[i], terms_snapshot: { synthetic_demo: true, title: i === 0 ? "Synthetic bookkeeping internship" : "Synthetic research internship" }, offered_start_date: "2027-05-01", offered_end_date_exclusive: "2027-06-12", offered_weekly_hours: 20, offered_total_hours: 120, offered_stipend_paise: i === 0 ? 300000 : 0, status: "pending", idempotency_key: `39000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, expires_at: "2027-01-01T00:00:00Z", created_by: recruiters[i] })));
await insertMissing("offer_events", offers.map((internship_offer_id, i) => ({ id: `3a000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, internship_offer_id, actor_profile_id: recruiters[i], event_type: "created", safe_metadata: { synthetic_demo: true } })));

process.stdout.write("Seeded synthetic institutions, students, employers, skills, draft internships, match/interest/shortlist rows, and pending offers. No records were published or verified. Synthetic test passwords were randomized and not retained or displayed.\n");






