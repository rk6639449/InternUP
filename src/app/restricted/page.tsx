import Link from "next/link";
import { AuthLayout } from "@/components/auth-layout";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const setup = error === "setup";
  return <AuthLayout title={setup ? "Finish setting up your account" : "Account access restricted"}
    description={setup ? "We created your account but couldn’t finish employer setup. Sign in to try again." : "This account needs review before you can continue. Contact your administrator if you need access."}>
    <div className="flex flex-wrap gap-2.5"><Link className="button button-primary" href="/login">Sign in</Link><Link className="button button-secondary" href="/">Return home</Link></div>
  </AuthLayout>;
}
