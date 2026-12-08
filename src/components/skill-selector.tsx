"use client";

import { useId, useState } from "react";
import { normalizeSkillName, searchSkills, type SkillCatalog } from "@/lib/skills/catalog";

type Selection = { ids: string[]; onChange: (ids: string[]) => void; label: string };

export function SkillSelector({
  catalog, categories, filterCategoryIds, skills, label = "Skills", unavailableSkillIds = [], maxSkills = 320,
}: {
  catalog: SkillCatalog | null;
  categories?: Selection;
  filterCategoryIds?: string[];
  skills?: Selection;
  label?: string;
  unavailableSkillIds?: string[];
  maxSkills?: number;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  if (!catalog) return <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">The skill catalog could not load. Refresh the page to try again.</p>;
  if (!catalog.categories.length && !catalog.skills.length) {
    return <p role="status" className="text-sm text-slate-600">The skill catalog is empty.</p>;
  }

  const categoryIds = categories?.ids ?? filterCategoryIds ?? [];
  const visible = searchSkills(catalog.skills, query).filter((skill) =>
    normalizeSkillName(query) || !categoryIds.length || categoryIds.includes(skill.category_id));
  const labels = new Map(catalog.skills.map((skill) => [skill.id, skill.name]));
  const categoryLabels = new Map(catalog.categories.map((category) => [category.id, category.name]));

  return <div className="space-y-4">
    {categories && <fieldset>
      <legend className="mb-2 text-sm font-semibold text-slate-800">{categories.label}</legend>
      <div className="flex flex-wrap gap-2">
        {catalog.categories.map((category) => {
          const selected = categories.ids.includes(category.id);
          return <button key={category.id} type="button" aria-pressed={selected}
            onClick={() => categories.onChange(selected ? categories.ids.filter((id) => id !== category.id) : [...categories.ids, category.id])}
            className={`min-h-10 rounded-lg border px-3 py-1.5 text-sm ${selected ? "border-brand bg-brand-soft font-semibold text-brand-dark" : "border-line text-muted hover:border-brand"}`}>
            {category.name}
          </button>;
        })}
      </div>
    </fieldset>}
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-slate-800">{skills?.label ?? label}</legend>
      {skills && skills.ids.length > 0 && <div className="mb-3 flex flex-wrap gap-2">
        {skills.ids.map((id) => <button key={id} type="button" aria-label={`Remove ${labels.get(id) ?? id}`}
          onClick={() => skills.onChange(skills.ids.filter((value) => value !== id))}
          className="min-h-10 rounded-lg bg-brand-soft px-3 py-1 text-sm font-medium text-brand-dark">
          {labels.get(id) ?? id} <span aria-hidden="true">×</span>
        </button>)}
      </div>}
      <label htmlFor={searchId} className="sr-only">Search {skills?.label ?? label}</label>
      <input id={searchId} type="search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by skill or alias" className="field-control" />
      {skills && skills.ids.length >= maxSkills && <p role="status" className="mt-2 text-sm">You can select up to {maxSkills} skills.</p>}
      {visible.length ? <ul className="mt-2 grid max-h-60 gap-1 overflow-y-auto rounded-lg border border-line p-2 sm:grid-cols-2">
        {visible.map((skill) => {
          const selected = skills?.ids.includes(skill.id) ?? false;
          return <li key={skill.id}>
            {skills ? <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md p-2 text-sm text-ink hover:bg-surface-quiet">
              <input type="checkbox" checked={selected}
                disabled={!selected && (unavailableSkillIds.includes(skill.id) || skills.ids.length >= maxSkills)}
                onChange={() => skills.onChange(selected ? skills.ids.filter((id) => id !== skill.id) : [...skills.ids, skill.id])}
                className="size-4" />
              <span>{skill.name}</span>
            </label> : <div>
              <p className="text-sm font-medium">{skill.name}</p>
              <p className="text-xs text-slate-600">{categoryLabels.get(skill.category_id)}</p>
              {skill.aliases.length > 0 && <p className="text-xs text-slate-600">{skill.aliases.join(", ")}</p>}
            </div>}
          </li>;
        })}
      </ul> : <p role="status" className="mt-2 text-sm text-slate-600">No skills match. Try another name or change the selected categories.</p>}
    </fieldset>
  </div>;
}
