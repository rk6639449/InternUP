import { matchLabel } from "@/features/matching/matching";
import type { Match, Opening } from "@/features/matching/types";

export function percentage(value: number) {
  return `${Math.round(value * 100)}%`;
}

export function MatchBadge({ score }: { score: number }) {
  return <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-semibold text-emerald-950">
    {matchLabel(score)} · {percentage(score)}
  </span>;
}

export function MatchSkills({ match, opening }: { match: Match; opening: Opening }) {
  const matched = opening.skills.filter((skill) => match.matchedSkillIds.includes(skill.id));
  const missing = opening.skills.filter((skill) => !skill.required && match.missingSkillIds.includes(skill.id));
  return <div className="mt-4 space-y-2 text-sm">
    <p><span className="font-medium text-slate-900">Matched skills </span>{matched.map(({ name }) => name).join(", ") || "None declared for this role"}</p>
    {missing.length > 0 && <p><span className="font-medium text-slate-900">Missing desired skills </span>{missing.map(({ name }) => name).join(", ")}</p>}
  </div>;
}

export function MatchReasons({ reasons }: { reasons: string[] }) {
  return <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
    {reasons.map((reason) => <li key={reason}>{reason}</li>)}
  </ul>;
}
