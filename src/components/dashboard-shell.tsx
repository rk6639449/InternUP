import Link from "next/link";
import { signOutAction } from "@/app/actions";

export type NavItem = { label: string; href: string; icon: string };

export function DashboardShell({ children, name, role, items, activeHref }: { children: React.ReactNode; name: string; role: string; items: NavItem[]; activeHref?: string }) {
  return (
    <div className="min-h-screen bg-[#f5f7f6] text-slate-900">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white px-5 py-6 lg:flex">
        <Link href="/" className="flex items-center gap-3 font-bold tracking-tight"><span className="grid size-9 place-items-center rounded-xl bg-emerald-800 text-sm text-white">K</span><span className="text-xl">kasauti<span className="text-emerald-700">.</span></span></Link>
        <p className="mb-3 mt-10 px-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Workspace</p>
        <nav className="space-y-1">{items.map((item, i) => <Link key={item.href} href={item.href} aria-current={(activeHref ? activeHref === item.href : i === 0) ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${(activeHref ? activeHref === item.href : i === 0) ? "bg-emerald-50 text-emerald-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}><span className="w-5 text-center" aria-hidden="true">{item.icon}</span>{item.label}</Link>)}</nav>
        <div className="mt-auto rounded-2xl bg-emerald-950 p-4 text-white"><p className="text-sm font-semibold">Built for real potential.</p><p className="mt-1 text-xs leading-5 text-emerald-100/75">Skills first. Clear terms. Better opportunities.</p></div>
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-5 backdrop-blur sm:px-8">
          <Link href="/" className="flex items-center gap-2 font-bold lg:hidden"><span className="grid size-8 place-items-center rounded-lg bg-emerald-800 text-white">K</span>kasauti</Link>
          <details className="relative lg:hidden"><summary className="cursor-pointer list-none rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">Menu</summary><nav className="absolute left-0 top-12 z-20 grid min-w-56 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">{items.map((item) => <Link key={item.href} href={item.href} className="rounded-lg px-3 py-2.5 text-sm text-slate-700 hover:bg-emerald-50">{item.icon} <span className="ml-2">{item.label}</span></Link>)}</nav></details>
          <div className="ml-auto flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-sm font-semibold">{name}</p><p className="text-xs capitalize text-slate-500">{role}</p></div><div className="grid size-9 place-items-center rounded-full bg-amber-100 font-semibold text-amber-950">{name.slice(0,1).toUpperCase()}</div><form action={signOutAction}><button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Log out</button></form></div>
        </header>
        <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-800">{eyebrow}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">{description}</p></div>{action}</div>;
}

export function StatCard({ label, value, detail, icon }: { label: string; value: string | number; detail: string; icon: string }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[.02]"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{label}</p><span className="grid size-9 place-items-center rounded-xl bg-emerald-50 text-emerald-800">{icon}</span></div><p className="mt-5 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></section>;
}

export function EmptyState({ title, detail, href, action }: { title: string; detail: string; href?: string; action?: string }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center"><span className="mx-auto grid size-11 place-items-center rounded-2xl bg-slate-100 text-xl text-slate-500">↗</span><h3 className="mt-4 font-semibold text-slate-900">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{detail}</p>{href&&<Link href={href} className="mt-5 inline-flex rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-900">{action??"Get started"}</Link>}</div>;
}

export function StatusBadge({ value }: { value: string }) {
  const tone = value === "verified" || value === "published" || value === "accepted" ? "bg-emerald-50 text-emerald-800" : value === "rejected" || value === "declined" || value === "suspended" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{value.replaceAll("_", " ")}</span>;
}
