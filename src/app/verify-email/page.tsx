import Link from "next/link";
import { AuthLayout } from "@/components/auth-layout";

export const instant = false;

export default function Page() {
  return <AuthLayout title="Check your email" description="Open the confirmation link we sent to verify your address and finish setting up your account.">
    <Link className="button button-secondary w-full" href="/login">Return to sign in</Link>
  </AuthLayout>;
}
