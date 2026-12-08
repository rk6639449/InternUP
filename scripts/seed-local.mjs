import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before seeding.");
}

const hostname = new URL(url).hostname.toLowerCase();
const supabaseUrl = new URL(url);
if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  || supabaseUrl.protocol !== "http:"
  || supabaseUrl.port !== "54321") {
  throw new Error("Refusing to seed a hosted Supabase project. This script only accepts a local URL.");
}
if (!process.argv.includes("--allow-local-seed")) {
  throw new Error("Pass --allow-local-seed to create synthetic accounts in the local Supabase database.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const names = [
  "Aarav Sample", "Aditi Sample", "Akhil Sample", "Ananya Sample", "Arjun Sample",
  "Bhavna Sample", "Dev Sample", "Farah Sample", "Gauri Sample", "Harsh Sample",
  "Isha Sample", "Kabir Sample", "Kavya Sample", "Kiran Sample", "Meera Sample",
  "Naman Sample", "Neha Sample", "Om Sample", "Pranav Sample", "Riya Sample",
  "Sana Sample", "Tara Sample", "Uday Sample", "Ved Sample", "Zoya Sample",
];

const districts = ["Gorakhpur", "Lucknow", "Kanpur Nagar", "Varanasi", "Jhansi"];
const studentInterests = ["accounts", "marketing", "software", "operations", "agriculture"];
const declaredSkills = [
  "excel.basic", "copywriting.basic", "python.basic", "inventory.track", "field.notes",
];

const { data: existingUsers, error: listError } = await supabase.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listError) throw listError;

const usersByEmail = new Map(existingUsers.users.map((user) => [user.email, user]));

async function ensureUser(email, fullName) {
  const existingUser = usersByEmail.get(email);
  if (existingUser) return existingUser;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: `Local-only-${crypto.randomUUID()}-Kasauti!`,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  usersByEmail.set(email, data.user);
  return data.user;
}

const collegeSlugs = [
  "synthetic-gorakhpur-commerce-college",
  "synthetic-lucknow-business-college",
  "synthetic-kanpur-technical-college",
  "synthetic-varanasi-arts-college",
  "synthetic-jhansi-agriculture-college",
];

const collegeLookups = await Promise.all(collegeSlugs.map(async (slug) => {
  const { data: college, error: collegeError } = await supabase
    .from("colleges")
    .select("id,university_id,slug")
    .eq("slug", slug)
    .single();
  if (collegeError) throw collegeError;

  const { data: program, error: programError } = await supabase
    .from("academic_programs")
    .select("id,degree_type")
    .eq("college_id", college.id)
    .single();
  if (programError) throw programError;
  return { ...college, programId: program.id, degreeType: program.degree_type };
}));

for (let index = 0; index < names.length; index += 1) {
  const fullName = names[index];
  const email = `student${String(index + 1).padStart(2, "0")}@kasauti.test`;
  const user = await ensureUser(email, fullName);
  const school = collegeLookups[index % collegeLookups.length];
  const academicYear = 2 + (index % 3);

  const { error: profileError } = await supabase.from("student_profiles").upsert({
    profile_id: user.id,
    university_id: school.university_id,
    college_id: school.id,
    academic_program_id: school.programId,
    academic_year: academicYear,
    semester: academicYear * 2,
    home_district: districts[index % districts.length],
  });
  if (profileError) throw profileError;

  const { error: availabilityError } = await supabase.from("student_availability").upsert({
    student_profile_id: user.id,
    starts_on: "2027-05-01",
    ends_on_exclusive: "2027-07-01",
    max_weekly_hours: 20 + (index % 3) * 5,
    preferred_weekly_hours: 15 + (index % 3) * 5,
  }, { onConflict: "student_profile_id,starts_on,ends_on_exclusive" });
  if (availabilityError) throw availabilityError;

  const { error: preferencesError } = await supabase.from("student_preferences").upsert({
    student_profile_id: user.id,
    preferred_work_modes: index % 2 === 0 ? ["remote", "hybrid"] : ["hybrid", "onsite"],
    acceptable_work_modes: ["remote", "hybrid", "onsite"],
    preferred_districts: [districts[index % districts.length]],
    minimum_stipend_paise: index % 4 === 0 ? 300000 : 0,
    target_stipend_paise: index % 4 === 0 ? 400000 : 300000,
    stipend_basis: "month",
    ppo_preference: index % 5 === 0 ? "preferred" : "indifferent",
    preferred_duration_weeks: 6 + (index % 3) * 2,
    preferred_weekly_hours: 15 + (index % 3) * 5,
    maximum_weekly_hours: 20 + (index % 3) * 5,
    required_academic_hours: index % 4 === 0 ? 120 : 0,
    non_negotiable_requirements: {},
  });
  if (preferencesError) throw preferencesError;

  const interestKey = studentInterests[index % studentInterests.length];
  const { error: interestError } = await supabase.from("student_interests").upsert({
    student_profile_id: user.id,
    interest_key: interestKey,
    priority: 1,
  }, { onConflict: "student_profile_id,interest_key" });
  if (interestError) throw interestError;

  const skillId = declaredSkills[index % declaredSkills.length];
  const { error: skillError } = await supabase.from("student_skills").upsert({
    student_profile_id: user.id,
    skill_id: skillId,
    declared_level: ["beginner", "intermediate", "advanced"][index % 3],
  }, { onConflict: "student_profile_id,skill_id" });
  if (skillError) throw skillError;
}

for (let index = 0; index < 5; index += 1) {
  const fullName = `Synthetic Recruiter ${index + 1}`;
  const email = `recruiter${String(index + 1).padStart(2, "0")}@kasauti.test`;
  const user = await ensureUser(email, fullName);
  const employerId = `30000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;

  const { error: roleError } = await supabase.from("profiles")
    .update({ role: "employer" })
    .eq("id", user.id);
  if (roleError) throw roleError;

  const { error: membershipError } = await supabase.from("employer_memberships").upsert({
    employer_profile_id: employerId,
    user_id: user.id,
    membership_role: "owner",
    is_active: true,
  }, { onConflict: "employer_profile_id,user_id" });
  if (membershipError) throw membershipError;
}

process.stdout.write("Seeded 25 synthetic students and 5 synthetic employer accounts locally.\n");
