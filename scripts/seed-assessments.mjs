import { createClient } from "@supabase/supabase-js";
import { generateAssessment } from "../src/features/skill-passport/gemini.ts";

const skillIds = [
  "microsoft-excel", "python.basic", "javascript", "react", "node-js", "sql.query", "git.workflow", "tally",
  "bookkeeping", "canva", "content-writing", "social-media-management", "figma", "communication", "data-preprocessing",
];
const requested = process.argv.slice(2);
if (requested.some((id) => !skillIds.includes(id))) throw new Error("Use one of the configured canonical seed IDs.");
const selected = requested.length ? requested : skillIds;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const [catalog, existing] = await Promise.all([
  db.from("skills").select("id,name,skill_categories(name)").eq("is_active", true).in("id", selected),
  db.from("assessment_tasks").select("skill_id").eq("status", "approved").eq("language", "en").in("skill_id", selected),
]);
if (catalog.error || existing.error || catalog.data.length !== selected.length) throw new Error("The hosted catalog could not be resolved.");
const prepared = new Set(existing.data.map((task) => task.skill_id));
for (const id of selected) {
  if (prepared.has(id)) continue;
  const skill = catalog.data.find((row) => row.id === id);
  try {
    const quiz = await generateAssessment({ id, name: skill.name, category: skill.skill_categories.name }, "en");
    const { error } = await db.rpc("store_skill_assessment", { p_skill: id, p_language: "en", p_token: null, p_quiz: quiz });
    if (error) throw Object.assign(new Error("Could not save assessment"), { code: error.code });
    prepared.add(id);
    console.log(`Prepared ${skill.name}`);
  } catch (error) {
    console.error(`Could not prepare ${skill.name}`, { code: error.code, status: error.status, name: error.name });
  }
}
console.log(`${prepared.size}/${selected.length} reusable assessments available`);
if (prepared.size !== selected.length) process.exitCode = 1;
