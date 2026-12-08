export type SkillCategory = { id: string; slug: string; name: string };
export type CatalogSkill = { id: string; category_id: string; name: string; aliases: string[] };
export type SkillCatalog = { categories: SkillCategory[]; skills: CatalogSkill[]; aliasCount: number };

export function normalizeSkillName(value: string) {
  return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
}

export function searchSkills(skills: CatalogSkill[], query: string) {
  const key = normalizeSkillName(query);
  return skills.filter((skill) => [skill.name, ...skill.aliases].some((name) => normalizeSkillName(name).includes(key)));
}

export function resolveSkillNames(skills: CatalogSkill[], names: string[]) {
  const ids = new Set<string>();
  const unmatched = new Map<string, string>();

  for (const name of names) {
    const key = normalizeSkillName(name);
    if (!key) continue;
    const exact = skills.filter((skill) => normalizeSkillName(skill.name) === key);
    const matches = exact.length ? exact : skills.filter(
      (skill) => skill.aliases.some((alias) => normalizeSkillName(alias) === key),
    );
    if (matches.length === 1) ids.add(matches[0].id);
    else if (!unmatched.has(key)) unmatched.set(key, name.trim());
  }

  return { ids: [...ids], unmatched: [...unmatched.values()] };
}

function appearsInDescription(name: string, description: string) {
  const literal = normalizeSkillName(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return Boolean(literal) && new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}+#])${literal}(?![\\p{L}\\p{M}\\p{N}+#])`, "u",
  ).test(normalizeSkillName(description));
}

export function resolveDraftSkills(
  skills: CatalogSkill[], description: string, requirements: string[], suggestions: string[],
) {
  // An extracted prerequisite must also appear in the employer's own input.
  const stated = requirements.filter((name) => appearsInDescription(name, description));
  const unconfirmed = requirements.filter((name) => !appearsInDescription(name, description));
  const required = resolveSkillNames(skills, stated);
  const suggested = resolveSkillNames(skills, [...suggestions, ...unconfirmed]);

  return {
    requiredSkillIds: required.ids,
    suggestedSkillIds: suggested.ids.filter((id) => !required.ids.includes(id)),
    unmatchedSkillNames: [...new Set([...required.unmatched, ...suggested.unmatched])],
  };
}
