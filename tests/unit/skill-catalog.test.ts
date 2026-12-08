import { describe, expect, it } from "vitest";
import { resolveDraftSkills, resolveSkillNames, searchSkills, type CatalogSkill } from "@/lib/skills/catalog";

const skills: CatalogSkill[] = [
  { id: "c", name: "C", aliases: [], category_id: "software" },
  { id: "cpp", name: "C++", aliases: ["CPP"], category_id: "software" },
  { id: "csharp", name: "C#", aliases: ["C Sharp"], category_id: "software" },
  { id: "java", name: "Java", aliases: [], category_id: "software" },
  { id: "javascript", name: "JavaScript", aliases: ["JS", "जावास्क्रिप्ट"], category_id: "software" },
  { id: "microsoft-excel", name: "Microsoft Excel", aliases: ["Excel", "एक्सेल"], category_id: "analytics" },
  { id: "tally", name: "Tally", aliases: ["टैली"], category_id: "finance" },
  { id: "gst.basics", name: "GST Basics", aliases: ["GST", "जीएसटी"], category_id: "finance" },
];

describe("shared skill catalog", () => {
  it("resolves Hindi and English names to the same canonical ID", () => {
    expect(resolveSkillNames(skills, [" Excel ", "एक्सेल", "टैली", "ＧＳＴ"])).toEqual({
      ids: ["microsoft-excel", "tally", "gst.basics"], unmatched: [],
    });
    expect(searchSkills(skills, "एक्सेल").map(({ id }) => id)).toEqual(["microsoft-excel"]);
  });

  it("preserves meaningful punctuation and leaves unknown and ambiguous inputs unresolved", () => {
    const ambiguous = [...skills, { id: "typing", name: "Typing", aliases: ["JS"], category_id: "professional" }];
    expect(resolveSkillNames(ambiguous, ["C", "C++", "C#", "Java", "JavaScript", "JS", "Business Intelligence"])).toEqual({
      ids: ["c", "cpp", "csharp", "java", "javascript"], unmatched: ["JS", "Business Intelligence"],
    });
  });

  it("does not turn unstated skills into prerequisites", () => {
    expect(resolveDraftSkills(
      skills, "Excel, C++ and JavaScript required", ["Excel", "C", "Java", "C++", "JavaScript", "QBasic"], ["GST"],
    )).toEqual({
      requiredSkillIds: ["microsoft-excel", "cpp", "javascript"],
      suggestedSkillIds: ["gst.basics", "c", "java"], unmatchedSkillNames: ["QBasic"],
    });
  });
});
