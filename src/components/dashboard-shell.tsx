import Link from "next/link";
import { WorkspaceNavigation } from "@/components/workspace-navigation";
import { Icon } from "@/components/ui";

export function DashboardShell({ children, name, role, activeHref }: { children: React.ReactNode; name: string; role: string; activeHref?: string }) {
  return <div className="workspace">
    <a href="#workspace-content" className="sr-only z-50 rounded bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2">Skip to content</a>
    <WorkspaceNavigation name={name} role={role} activeHref={activeHref} />
    <div className="workspace-body"><main id="workspace-content" className="workspace-main">{children}</main></div>
  </div>;
}

export function PageHeading({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return <header className="workspace-heading">
    <div className="min-w-0"><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {action && <div className="max-w-full shrink-0">{action}</div>}
  </header>;
}

export function StatCard({ label, value, detail }: { label: string; value: string | number; detail?: string }) {
  return <section className="metric">
    <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
    <p className="metric-value">{value}</p>
    {detail && <p className="mt-1.5 text-xs leading-relaxed text-muted">{detail}</p>}
  </section>;
}

export function EmptyState({ title, detail, href, action }: { title: string; detail: string; href?: string; action?: string }) {
  return <div className="panel px-4 py-5 sm:p-6">
    <h3 className="font-semibold">{title}</h3>
    <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{detail}</p>
    {href && action && <Link href={href} className="text-link mt-3 inline-flex min-h-10 items-center gap-2">{action}<Icon name="arrow" size={16} /></Link>}
  </div>;
}

export function StatusBadge({ value }: { value: string }) {
  const status = value.toLowerCase().replaceAll("_", " ");
  const tone = ["verified", "published", "accepted", "confirmed", "approved"].includes(status) ? "success"
    : ["rejected", "declined", "suspended"].includes(status) ? "danger"
      : ["pending", "pending review", "under review", "awaiting response", "invited"].includes(status) ? "warning" : "neutral";
  return <span className={`status status-${tone} capitalize`}><span className="status-dot" aria-hidden="true" />{value.replaceAll("_", " ")}</span>;
}
