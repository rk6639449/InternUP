import { Brand } from "@/components/ui";

export function SetupFrame({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <div className="min-h-svh">
    <header className="border-b border-line bg-surface"><div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-7"><Brand /></div></header>
    <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-9">
      <header className="workspace-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div></header>
      {children}
    </main>
  </div>;
}
