import Image from "next/image";
import { Brand } from "@/components/ui";

export function AuthLayout({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <div className="auth-layout">
    <aside className="auth-story" aria-label="About Kasauti">
      <div><Brand light /></div>
      <div className="flex min-h-0 max-w-xl flex-1 flex-col justify-center gap-6">
        <p className="max-w-[10ch] text-4xl leading-none font-semibold tracking-[-.055em] lg:text-5xl xl:text-[3.75rem]">Show what you can do.</p>
        <div className="landing-photo aspect-[6/5] max-h-[42vh]">
          <Image src="/images/kasauti-collaboration.webp" alt="" fill sizes="(min-width: 1440px) 29vw, (min-width: 768px) 38vw, 1px" className="object-cover" />
        </div>
      </div>
    </aside>
    <main className="auth-main">
      <div className="auth-mobile-brand"><Brand /></div>
      <div className="auth-form-panel">
        <header className="auth-header mb-5 sm:mb-6"><h1>{title}</h1>{description && <p>{description}</p>}</header>
        {children}
      </div>
    </main>
  </div>;
}
