"use client";

import { useState } from "react";
import { SkillSelector } from "@/components/skill-selector";
import type { SkillCatalog } from "@/lib/skills/catalog";

export function StudentTaxonomyFields({ initial }: {
  initial: { catalog: SkillCatalog; categoryIds: string[]; skillIds: string[] } | null;
}) {
  const [categoryIds, setCategories] = useState(initial?.categoryIds ?? []);
  const [skillIds, setSkills] = useState(initial?.skillIds ?? []);

  return <div>
    <p className="mb-3 text-sm text-muted">Skills you add here are self-declared.</p>
    {initial && <>
      <input type="hidden" name="saveStudentTaxonomy" value="yes" />
      {categoryIds.map((id) => <input type="hidden" key={id} name="careerCategoryId" value={id} />)}
      {skillIds.map((id) => <input type="hidden" key={id} name="studentSkillId" value={id} />)}
    </>}
    <SkillSelector catalog={initial?.catalog ?? null}
      categories={{ ids: categoryIds, onChange: setCategories, label: "Career interests" }}
      skills={{ ids: skillIds, onChange: setSkills, label: "Skills you possess" }} />
  </div>;
}
