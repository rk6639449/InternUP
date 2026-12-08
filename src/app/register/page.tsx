import Link from "next/link";
import { signUpAction } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { AuthLayout } from "@/components/auth-layout";
import { PasswordField } from "@/components/password-field";
import { Icon, Notice } from "@/components/ui";

export const instant = false;

const messages: Record<string, string> = {
  invalid: "Check the required fields and try again.", email: "Enter a valid email address.", name: "Enter your full name.",
  role: "Choose Student or Employer.", terms: "Accept the terms and privacy notice to continue.",
  redirect: "Email verification is temporarily unavailable. Try again later.",
  setup: "Your account was created. Sign in to continue setting up your organization.",
  password: "Choose a stronger password with at least 12 characters.",
  config: "Account creation is temporarily unavailable. Try again later.",
  signup: "We couldn’t create your account. If you’ve already registered, sign in or reset your password.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; role?: string }> }) {
  const { error, role } = await searchParams;
  const employer = role === "employer";
  return <AuthLayout title="Create your account">
    {error && <Notice tone="error" className="mb-4">{messages[error] ?? messages.signup}</Notice>}
    <form action={signUpAction} className="space-y-3.5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Join as</legend>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="auth-role"><input type="radio" name="role" value="student" defaultChecked={!employer} />
            <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon name="passport" size={16} className="hidden min-[360px]:block" />Student</span>
            <span className="auth-role-description">Find internships</span>
          </label>
          <label className="auth-role"><input type="radio" name="role" value="employer" defaultChecked={employer} />
            <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon name="briefcase" size={16} className="hidden min-[360px]:block" />Employer</span>
            <span className="auth-role-description">Find candidates</span>
          </label>
        </div>
      </fieldset>
      <label className="field-label">Full name<input className="field-control" name="fullName" autoComplete="name" required maxLength={160} /></label>
      <label className="field-label">Email<input className="field-control" name="email" type="email" autoComplete="email" required /></label>
      <PasswordField newPassword />
      <label className="flex min-h-10 items-center gap-2.5 text-sm"><input className="size-4" name="terms" type="checkbox" required />I accept the terms and privacy notice.</label>
      <ActionButton className="w-full" pendingLabel="Creating account…">Create account</ActionButton>
    </form>
    <p className="mt-5 border-t border-line pt-4 text-sm text-muted">Already have an account? <Link href="/login" className="text-link">Sign in</Link></p>
  </AuthLayout>;
}
