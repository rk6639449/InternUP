"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, waiting, className }: { children: React.ReactNode; waiting: string; className: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} type="submit">{pending ? waiting : children}</button>;
}
