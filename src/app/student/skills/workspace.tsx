import { DashboardShell, PageHeading } from "@/components/dashboard-shell";

export const primaryButton = "button button-primary";
export const secondaryButton = "button button-secondary";

export function PassportWorkspace({ name, title, description, children }: {
  name: string; title: string; description: string; children: React.ReactNode;
}) {
  return <DashboardShell name={name} role="Student" activeHref="/student/skills">
    <PageHeading title={title} description={description} />
    {children}
  </DashboardShell>;
}
