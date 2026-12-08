"use client";

import { useId, useState } from "react";

export function PasswordField({ label = "Password", newPassword = false }: { label?: string; newPassword?: boolean }) {
  const [show, setShow] = useState(false);
  const id = useId();
  const hint = `${id}-hint`;
  return <div className="field-label">
    <label htmlFor={id}>{label}</label>
    <div className="relative min-w-0">
      <input id={id} name="password" type={show ? "text" : "password"} autoComplete={newPassword ? "new-password" : "current-password"}
        minLength={newPassword ? 12 : undefined} aria-describedby={newPassword ? hint : undefined} required className="field-control pr-20!" />
      <button type="button" aria-controls={id} aria-pressed={show}
        className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-semibold text-brand hover:bg-brand-soft" onClick={() => setShow(!show)}>
        {show ? "Hide" : "Show"}<span className="sr-only"> password</span>
      </button>
    </div>
    {newPassword && <p id={hint} className="text-xs font-normal text-muted">Use at least 12 characters.</p>}
  </div>;
}
