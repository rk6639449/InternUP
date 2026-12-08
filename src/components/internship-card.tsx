import { MatchBadge } from "@/components/match-summary";
import { Icon, type IconName } from "@/components/ui";

export function InternshipHeader({ title, employer, demo, score, heading = "h3" }: {
  title: string; employer: string; demo?: boolean; score?: number | null; heading?: "h2" | "h3";
}) {
  const Heading = heading;
  return <header className="flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-2">
    <div className="min-w-0 flex-1 basis-44">
      <Heading className="text-[1.0625rem] leading-snug font-semibold tracking-tight">{title}</Heading>
      <p className="mt-1 text-sm text-muted">{employer}{demo && <span> · Hackathon demo</span>}</p>
    </div>
    {score != null && <MatchBadge score={score} />}
  </header>;
}

export function InternshipMeta({ stipend, duration, location, mode, hours }: {
  stipend?: string; duration?: string; location?: string; mode?: string; hours?: string;
}) {
  const items: { label?: string; icon: IconName }[] = [
    { label: stipend, icon: "briefcase" }, { label: duration, icon: "calendar" },
    { label: [location, mode].filter(Boolean).join(" · "), icon: "pin" }, { label: hours, icon: "calendar" },
  ];
  return <ul className="plain-metadata mt-3" aria-label="Internship terms">
    {items.map(({ label, icon }, index) => label && <li className="inline-flex min-w-0 items-center gap-1.5" key={index}>
      <Icon name={icon} size={15} className="shrink-0 text-brand" />{label}
    </li>)}
  </ul>;
}
