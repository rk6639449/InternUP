import { createClient } from "@supabase/supabase-js";

const args = new Set(process.argv.slice(2));
const projectArg = process.argv.find((arg) => arg.startsWith("--project-ref="));
const expectedRef = projectArg?.split("=")[1];
const confirmed = args.has("--confirm-synthetic-institution-seed");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!confirmed || expectedRef !== "amocaeukstntldqamvrd") {
  throw new Error("Pass --project-ref=amocaeukstntldqamvrd and --confirm-synthetic-institution-seed.");
}
if (!url || !serviceKey || new URL(url).hostname !== `${expectedRef}.supabase.co`) {
  throw new Error("Configured Supabase project does not match the confirmed project reference or server key is missing.");
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const universities = [
  { id: "10000000-0000-4000-8000-000000000001", slug: "synthetic-purvanchal-university", name: "Synthetic Purvanchal University", district: "Gorakhpur", verification_status: "unverified" },
  { id: "10000000-0000-4000-8000-000000000002", slug: "synthetic-awadh-university", name: "Synthetic Awadh University", district: "Lucknow", verification_status: "unverified" },
  { id: "10000000-0000-4000-8000-000000000003", slug: "synthetic-bundelkhand-university", name: "Synthetic Bundelkhand University", district: "Jhansi", verification_status: "unverified" },
];
const colleges = [
  { id: "11000000-0000-4000-8000-000000000001", university_id: universities[0].id, slug: "synthetic-gorakhpur-commerce-college", name: "Synthetic Gorakhpur Commerce College", district: "Gorakhpur" },
  { id: "11000000-0000-4000-8000-000000000002", university_id: universities[1].id, slug: "synthetic-lucknow-business-college", name: "Synthetic Lucknow Business College", district: "Lucknow" },
  { id: "11000000-0000-4000-8000-000000000003", university_id: universities[1].id, slug: "synthetic-kanpur-technical-college", name: "Synthetic Kanpur Technical College", district: "Kanpur Nagar" },
  { id: "11000000-0000-4000-8000-000000000004", university_id: universities[0].id, slug: "synthetic-varanasi-arts-college", name: "Synthetic Varanasi Arts College", district: "Varanasi" },
  { id: "11000000-0000-4000-8000-000000000005", university_id: universities[2].id, slug: "synthetic-jhansi-agriculture-college", name: "Synthetic Jhansi Agriculture College", district: "Jhansi" },
];
const programs = [
  ["BCom", "Bachelor of Commerce"], ["BBA", "Bachelor of Business Administration"],
  ["BTech", "Bachelor of Technology"], ["BA", "Bachelor of Arts"], ["BSc", "Bachelor of Science"],
].map(([degree_type, name], index) => ({
  id: `12000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  college_id: colleges[index].id,
  slug: degree_type.toLowerCase(),
  name,
  degree_type,
}));

async function insertMissing(table, rows) {
  const ids = rows.map((row) => row.id);
  const { data: existing, error: readError } = await supabase.from(table).select("id").in("id", ids);
  if (readError) throw new Error(`${table} preflight failed (${readError.code}).`);
  if (existing.length) throw new Error(`${table} contains some reserved synthetic IDs already; inspect them before seeding.`);
  const { error } = await supabase.from(table).upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(`${table} insert failed (${error.code}).`);
}

await insertMissing("universities", universities);
await insertMissing("colleges", colleges);
await insertMissing("academic_programs", programs);

for (const [table, expected] of [["universities", 3], ["colleges", 5], ["academic_programs", 5]]) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true }).in("id", table === "universities" ? universities.map((row) => row.id) : table === "colleges" ? colleges.map((row) => row.id) : programs.map((row) => row.id));
  if (error || count !== expected) throw new Error(`${table} verification failed.`);
}

process.stdout.write("Inserted and verified 3 synthetic universities, 5 synthetic colleges, and 5 synthetic programs in the confirmed project.\n");
