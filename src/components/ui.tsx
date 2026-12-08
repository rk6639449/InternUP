import Link from "next/link";

const paths = {
  home: "m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
  briefcase: "M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zm-1 6h18m-11 0v2h4v-2",
  match: "M4 8h15m-4-4 4 4-4 4M20 16H5m4 4-4-4 4-4",
  passport: "M5 3h12a2 2 0 0 1 2 2v15H7a2 2 0 0 1-2-2zm0 14a2 2 0 0 1 2-2h12M9 7h6m-6 4h6",
  inbox: "M3 13 6 5h12l3 8v6H3zm0 0h5l2 3h4l2-3h5",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  settings: "M12 3h2l.7 2.5 2 .9 2.3-1.2 1.5 1.5-1.2 2.3.9 2 2.5.7v2l-2.5.7-.9 2 1.2 2.3-1.5 1.5-2.3-1.2-2 .9L14 21h-2l-.7-2.5-2-.9L7 18.8l-1.5-1.5 1.2-2.3-.9-2-2.5-.7v-2l2.5-.7.9-2L5.5 5.3 7 3.8l2.3 1.2 2-.9zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  plus: "M12 5v14M5 12h14",
  users: "M15 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM4 20v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2M18 4a3.5 3.5 0 0 1 0 7m2 2a4 4 0 0 1 2 4v3",
  building: "M4 21V3h13v18M2 21h20M17 8h3v13M8 7h.01M13 7h.01M8 11h.01M13 11h.01M8 15h.01M13 15h.01M10 21v-3",
  shield: "M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Zm-3-10 2 2 4-4",
  flag: "M5 22V3m0 1c4-5 10 5 15 0v11c-5 5-11-5-15 0",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  arrowUp: "M6 18 18 6M8 6h10v10",
  chevron: "m8 10 4 4 4-4",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M18 6 6 18",
  logout: "M10 17l5-5-5-5m5 5H3m9-8h6a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6",
  search: "M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1.5 4.5L21 21",
  mic: "M9 9V5a3 3 0 0 1 6 0v4a3 3 0 0 1-6 0Zm10 0a7 7 0 0 1-14 0m7 7v5m-3 0h6",
  text: "M4 5h16M4 10h16M4 15h12M4 20h9",
  mail: "M3 5h18v14H3zm0 1 9 7 9-7",
  calendar: "M4 6h16v15H4zm4-3v6m8-6v6M4 11h16",
  pin: "M19 10c0 4-7 11-7 11S5 14 5 10a7 7 0 0 1 14 0Zm-7 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  filter: "M4 6h16M7 12h10m-7 6h4M8 4v4m8 2v4m-4 2v4",
  check: "m5 12 4 4L19 6",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 19, className }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function Brand({ light = false }: { light?: boolean }) {
  return <Link href="/" aria-label="Kasauti home" className={`brand ${light ? "brand-light" : ""}`}>
    <span className="brand-mark" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M6.5 5.5v13m11-13-8 6.5 8 6.5" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    <span>kasauti<span className={light ? "text-[#bfe0cf]" : "text-brand"}>.</span></span>
  </Link>;
}

export function Notice({ children, tone = "info", className = "" }: {
  children: React.ReactNode; tone?: "info" | "success" | "warning" | "error"; className?: string;
}) {
  return <div role={tone === "error" ? "alert" : "status"} className={`notice notice-${tone} ${className}`}>{children}</div>;
}
