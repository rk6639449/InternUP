import Link from "next/link";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const setupFailed = error === "setup";
  return <main className="mx-auto max-w-lg px-6 py-20">
    <h1 className="text-3xl font-semibold">{setupFailed ? "Account setup needs attention" : "Account access restricted"}</h1>
    <p className="mt-4">{setupFailed ? "Your email account was created, but employer setup could not finish. The site owner needs to check the Supabase auth migrations and Vercel function logs." : "This account needs authorized review or setup before continuing."}</p>
    <nav className="mt-5 flex gap-5"><Link className="underline" href="/login">Sign in</Link><Link className="underline" href="/">Return home</Link></nav>
  </main>;
}
