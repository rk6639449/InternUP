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
    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-60">
    {pending ? pendingLabel : label}
  </button>;
}
