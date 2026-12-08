import Link from "next/link";
import { signInAction } from "@/app/actions";
import { AuthLayout } from "@/components/auth-layout";
import { ActionButton } from "@/components/action-button";
import { PasswordField } from "@/components/password-field";
import { Notice } from "@/components/ui";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const { error, reset } = await searchParams;
  return <AuthLayout title="Welcome back" description="Sign in to your Kasauti account.">
    {error && <Notice tone="error" className="mb-4">Check your email and password. If you just registered, verify your email first.</Notice>}
    {reset && <Notice tone="success" className="mb-4">Password updated. Sign in with your new password.</Notice>}
    <form action={signInAction} className="space-y-4">
      <label className="field-label">Email<input className="field-control" name="email" type="email" autoComplete="email" required /></label>
      <PasswordField />
      <div className="flex justify-end"><Link href="/forgot-password" className="text-link inline-flex min-h-9 items-center">Forgot password?</Link></div>
      <ActionButton className="w-full" pendingLabel="Signing in…">Sign in</ActionButton>
    </form>
    <p className="mt-5 border-t border-line pt-4 text-sm text-muted">New to Kasauti? <Link href="/register" className="text-link">Create an account</Link></p>
  </AuthLayout>;
}
