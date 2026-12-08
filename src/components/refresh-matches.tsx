"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

export function RefreshMatches({ label = "Refresh matches", pendingLabel = "Refreshing…" }: {
  label?: string;
  pendingLabel?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}
    className="button button-secondary">
    {pending ? pendingLabel : label}
  </button>;
}
