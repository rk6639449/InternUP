import { DashboardShell, PageHeading } from "@/components/dashboard-shell";

const nav = [
  { label: "Overview", href: "/student/dashboard", icon: "⌂" },
  { label: "Opportunities", href: "/student/opportunities", icon: "✦" },
  { label: "My Matches", href: "/student/matches", icon: "⇄" },
  { label: "Skill Passport", href: "/student/skills", icon: "✳" },
  { label: "Applications / Offers", href: "/student/applications", icon: "▤" },
  { label: "My Profile", href: "/student/onboarding", icon: "◉" },
  { label: "Settings", href: "/student/settings", icon: "⚙" },
];

export const primaryButton = "inline-flex items-center rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";
export const secondaryButton = "inline-flex items-center rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";

export function PassportWorkspace({ name, title, description, children }: {
  name: string; title: string; description: string; children: React.ReactNode;
}) {
  return <DashboardShell name={name} role="Student" items={nav} activeHref="/student/skills">
    <PageHeading eyebrow="Student workspace" title={title} description={description} />
    {children}
  </DashboardShell>;
}
