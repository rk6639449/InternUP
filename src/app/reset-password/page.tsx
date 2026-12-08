import Link from "next/link";
import { updatePasswordAction } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { AuthLayout } from "@/components/auth-layout";
import { PasswordField } from "@/components/password-field";
import { Notice } from "@/components/ui";

export const instant = false;

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <AuthLayout title="Choose a new password">
    {error && <Notice tone="error" className="mb-4">Your recovery session expired or the password was invalid. Try again or request a new link.</Notice>}
    <form action={updatePasswordAction} className="space-y-4">
      <PasswordField label="New password" newPassword />
      <ActionButton className="w-full" pendingLabel="Updating password…">Update password</ActionButton>
    </form>
    {error && <Link className="text-link mt-5 inline-flex min-h-10 items-center" href="/forgot-password">Request a new link</Link>}
  </AuthLayout>;
}
