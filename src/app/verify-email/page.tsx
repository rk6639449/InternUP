export const instant = false;

import Link from "next/link"; export default function Page(){return <main className="mx-auto max-w-lg px-6 py-20"><h1 className="text-3xl font-semibold">Check your email</h1><p className="mt-4">Open the confirmation link to verify your address and continue onboarding.</p><Link className="mt-6 inline-block underline" href="/login">Return to sign in</Link></main>}
