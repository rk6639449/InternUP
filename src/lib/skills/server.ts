import type { createClient } from "@/lib/supabase/server";
import type { SkillCatalog } from "./catalog";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function loadSkillCatalog(client: Client, signal?: AbortSignal): Promise<SkillCatalog | null> {
  const categoryQuery = client.from("skill_categories").select("id,slug,name").eq("is_active", true).order("display_order").order("name");
  const skillQuery = client.from("skills").select("id,category_id,name").eq("is_active", true).order("name");
  const aliasQuery = client.from("skill_aliases").select("skill_id,alias_text").order("alias_text");
  if (signal) {
    categoryQuery.abortSignal(signal);
    skillQuery.abortSignal(signal);
    aliasQuery.abortSignal(signal);
  }
  const [categories, skills, aliases] = await Promise.all([
    categoryQuery, skillQuery, aliasQuery,
  ]);
  if (categories.error || skills.error || aliases.error) {
    console.error("Skill catalog load failed", {
      categories: categories.error?.code, skills: skills.error?.code, aliases: aliases.error?.code,
    });
    return null;
  }

  const activeCategories = new Set(categories.data.map((category) => category.id));
  const aliasMap = new Map<string, string[]>();
  for (const alias of aliases.data) {
    const names = aliasMap.get(alias.skill_id) ?? [];
    names.push(alias.alias_text);
    aliasMap.set(alias.skill_id, names);
  }
  return {
    categories: categories.data,
    skills: skills.data.filter((skill) => activeCategories.has(skill.category_id))
      .map((skill) => ({ ...skill, aliases: aliasMap.get(skill.id) ?? [] })),
    aliasCount: aliases.data.length,
  };
}

export async function loadStudentTaxonomy(client: Client, studentId: string) {
  const [catalog, interests, claims] = await Promise.all([
    loadSkillCatalog(client),
    client.from("student_interests").select("skill_category_id").eq("student_profile_id", studentId),
    client.from("student_skills").select("skill_id").eq("student_profile_id", studentId),
  ]);
  if (!catalog || interests.error || claims.error) return null;

  const activeCategories = new Set(catalog.categories.map(({ id }) => id));
  const activeSkills = new Set(catalog.skills.map(({ id }) => id));
  return {
    catalog,
    categoryIds: interests.data.flatMap(({ skill_category_id }) =>
      typeof skill_category_id === "string" && activeCategories.has(skill_category_id) ? [skill_category_id] : []),
    skillIds: claims.data.map(({ skill_id }) => skill_id).filter((id) => activeSkills.has(id)),
  };
}
