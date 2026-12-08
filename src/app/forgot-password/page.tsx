import Link from "next/link";
import { forgotPasswordAction } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { AuthLayout } from "@/components/auth-layout";
import { Notice } from "@/components/ui";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return <AuthLayout title="Reset your password" description="Enter the email address you use to sign in.">
    {sent && <Notice tone="success" className="mb-4">If there’s an account with that email, a recovery link is on its way.</Notice>}
    <form action={forgotPasswordAction} className="space-y-4">
      <label className="field-label">Email<input className="field-control" name="email" type="email" autoComplete="email" required /></label>
      <ActionButton className="w-full" pendingLabel="Sending email…">Send recovery email</ActionButton>
    </form>
    <Link className="text-link mt-5 inline-flex min-h-10 items-center" href="/login">Back to sign in</Link>
  </AuthLayout>;
}
