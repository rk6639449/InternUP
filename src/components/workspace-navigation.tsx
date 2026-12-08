"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { signOutAction } from "@/app/actions";
import { Brand, Icon, type IconName } from "@/components/ui";
import { ActionButton } from "@/components/action-button";

type Item = { label: string; href: string; icon: IconName };
const student: Item[] = [
  { label: "Overview", href: "/student/dashboard", icon: "home" },
  { label: "Discover internships", href: "/student/opportunities", icon: "briefcase" },
  { label: "My matches", href: "/student/matches", icon: "match" },
  { label: "Skill Passport", href: "/student/skills", icon: "passport" },
  { label: "Applications / Offers", href: "/student/applications", icon: "inbox" },
  { label: "Profile", href: "/student/onboarding", icon: "user" },
  { label: "Settings", href: "/student/settings", icon: "settings" },
];
const employer: Item[] = [
  { label: "Overview", href: "/employer/dashboard", icon: "home" },
  { label: "Post internship", href: "/employer/post-internship", icon: "plus" },
  { label: "My internships", href: "/employer/internships", icon: "briefcase" },
  { label: "Candidates", href: "/employer/shortlists", icon: "users" },
  { label: "Offers", href: "/employer/offers", icon: "inbox" },
  { label: "Organization", href: "/employer/organization", icon: "building" },
  { label: "Settings", href: "/employer/settings", icon: "settings" },
];
const admin: Item[] = [
  { label: "Overview", href: "/admin/dashboard", icon: "home" },
  { label: "Employer verification", href: "/admin/dashboard#verification", icon: "shield" },
  { label: "Internship review", href: "/admin/dashboard#internships", icon: "briefcase" },
  { label: "Trust & safety", href: "/admin/dashboard#flags", icon: "flag" },
  { label: "Audit log", href: "/admin/dashboard#audit", icon: "list" },
  { label: "Skill catalog", href: "/admin/dashboard#skills", icon: "passport" },
];

function Navigation({ items, active, close }: { items: Item[]; active: string; close?: () => void }) {
  return <nav aria-label="Workspace" className="grid gap-0.5">
    {items.map(({ label, href, icon }) => {
      const props = { href, className: "workspace-nav-link", onClick: close, "aria-current": href === active ? "page" as const : undefined };
      const content = <><Icon name={icon} size={18} className="shrink-0" /><span>{label}</span></>;
      return href.includes("#") ? <a key={href} {...props}>{content}</a> : <Link key={href} {...props}>{content}</Link>;
    })}
  </nav>;
}

function watchHash(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function Account({ name, role }: { name: string; role: string }) {
  return <div className="mt-auto space-y-2 border-t border-line pt-3">
    <div className="workspace-account px-2 py-1">
      <span className="workspace-avatar" aria-hidden="true">{name.trim()[0]?.toUpperCase() || "K"}</span>
      <div className="min-w-0"><p className="truncate text-[0.8125rem] font-semibold" title={name}>{name}</p><p className="text-xs text-muted">{role}</p></div>
    </div>
    <form action={signOutAction}><ActionButton variant="quiet" pendingLabel="Signing out…" className="w-full justify-start! px-2!">
      <Icon name="logout" size={17} /> Sign out
    </ActionButton></form>
  </div>;
}

export function WorkspaceNavigation({ name, role, activeHref }: { name: string; role: string; activeHref?: string }) {
  const pathname = usePathname();
  const hash = useSyncExternalStore(watchHash, () => window.location.hash, () => "");
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const items = role === "Student" ? student : role === "Employer" ? employer : admin;
  const active = items.find(({ href }) => href === pathname + hash && Boolean(hash))?.href
    ?? activeHref ?? items.find(({ href }) => !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`)))?.href ?? items[0].href;
  const close = () => dialog.current?.close();

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onResize = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  return <>
    <aside className="workspace-sidebar">
      <div className="px-2"><Brand /></div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1"><Navigation items={items} active={active} /></div>
      <Account name={name} role={role} />
    </aside>
    <header className="workspace-mobile-header">
      <Brand />
      <button ref={opener} className="button button-secondary" type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" aria-controls="workspace-menu">
        <Icon name="menu" size={18} /> Menu
      </button>
    </header>
    <dialog ref={dialog} id="workspace-menu" className="workspace-drawer" aria-labelledby="workspace-menu-title"
      onClick={(event) => { if (event.target === event.currentTarget) close(); }} onClose={() => opener.current?.focus()}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="workspace-menu-title" className="text-lg font-semibold">{role} workspace</h2>
        <button type="button" onClick={close} aria-label="Close menu" className="button button-quiet px-2.5!"><Icon name="close" /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-1"><Navigation items={items} active={active} close={close} /></div>
      <Account name={name} role={role} />
    </dialog>
  </>;
}
