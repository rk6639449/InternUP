import Image from "next/image";
import Link from "next/link";
import { Brand, Icon, type IconName } from "@/components/ui";

const steps: { title: string; description: string; icon: IconName }[] = [
  { title: "Find your fit", description: "See internships ranked by how well your skills, interests, and preferences fit the role.", icon: "match" },
  { title: "Show your skills", description: "Build a Skill Passport with practical assessments that show employers what you can do.", icon: "passport" },
  { title: "Agree to clear terms", description: "Review the schedule, stipend, and responsibilities before accepting an internship.", icon: "check" },
];

export default function Home() {
  return <div className="landing-page min-h-svh">
    <header className="site-line">
      <div className="site-width site-masthead">
        <div><Brand /></div>
        <nav aria-label="Main navigation" className="site-navigation row-start-2 md:row-start-1">
          <a href="#how-it-works">How it works</a>
          <a href="#students">For students</a>
          <a href="#employers">For employers</a>
        </nav>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 sm:gap-5 md:col-start-3">
          <Link href="/login" className="text-link shrink-0">Sign in</Link>
          <Link href="/register" className="button button-primary px-3! sm:px-4!">Get started</Link>
        </div>
      </div>
    </header>

    <main>
      <section className="site-width landing-hero">
        <div className="min-w-0">
          <h1>Find the right internship. <span>Show what you can do.</span></h1>
          <p className="mt-5 max-w-[37rem] text-base leading-relaxed text-muted sm:mt-6 sm:text-lg">Kasauti connects students and employers across Uttar Pradesh through skills, availability, and clear internship terms.</p>
          <div className="mt-6 flex flex-wrap gap-2.5 sm:mt-7">
            <Link href="/register?role=student" className="button button-primary">Find an internship <Icon name="arrow" size={18} /></Link>
            <Link href="/register?role=employer" className="button button-secondary">Hire interns</Link>
          </div>
        </div>
        <div className="landing-photo">
          <Image src="/images/kasauti-collaboration.webp" alt="Two students reviewing a project together" fill preload
            className="object-cover object-center" sizes="(min-width: 1024px) 46vw, 96vw" />
        </div>
      </section>

      <section id="how-it-works" className="site-line border-t border-line bg-surface py-10 sm:py-14">
        <div className="site-width">
          <h2 className="landing-section-title">How it works</h2>
          <div className="mt-4 grid md:mt-8 md:grid-cols-3">
            {steps.map(({ title, description, icon }) => <article className="landing-step" key={title}>
              <Icon name={icon} size={23} className="mb-3 text-brand" />
              <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
              <p className="mt-1.5 max-w-[30rem] text-sm leading-relaxed text-muted">{description}</p>
            </article>)}
          </div>
        </div>
      </section>

      <section className="landing-paths py-6 sm:py-12">
        <div className="site-width grid gap-0 md:grid-cols-2 md:gap-10">
          <article id="students" className="landing-path">
            <h2 className="landing-section-title">For students</h2>
            <p className="mt-3 max-w-[27rem] text-sm leading-relaxed text-[#d1e2d9] sm:text-base">Explore openings that fit your interests, take optional skill assessments, and respond to invitations in one place.</p>
            <Link href="/register?role=student" className="button button-secondary mt-5">Create a student account <Icon name="arrow" size={16} /></Link>
          </article>
          <article id="employers" className="landing-path">
            <h2 className="landing-section-title">For employers</h2>
            <p className="mt-3 max-w-[29rem] text-sm leading-relaxed text-[#d1e2d9] sm:text-base">Draft an internship by voice or text in Hindi, English, or Hinglish. Review candidates’ relevant skills and send invitations from your shortlist.</p>
            <Link href="/register?role=employer" className="button button-secondary mt-5">Create an employer account <Icon name="arrow" size={16} /></Link>
          </article>
        </div>
      </section>
    </main>

    <footer className="bg-surface">
      <div className="site-width flex flex-wrap items-center justify-between gap-4 py-5 sm:py-7">
        <Brand />
        <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-5">
          <a href="#how-it-works" className="text-link">How it works</a><Link href="/login" className="text-link">Sign in</Link>
        </nav>
      </div>
    </footer>
  </div>;
}
