"use client";

import { useFormStatus } from "react-dom";

export function ActionButton({ children, pendingLabel = "Saving…", variant = "primary", className = "", disabled, ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingLabel?: string; variant?: "primary" | "secondary" | "quiet" | "danger" }) {
  const { pending } = useFormStatus();
  return <button type="submit" {...props} className={`button button-${variant} ${className}`} disabled={disabled || pending} aria-busy={pending || undefined}>
    {pending ? pendingLabel : children}
  </button>;
}
