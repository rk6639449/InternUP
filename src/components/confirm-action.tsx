"use client";

import { useId, useRef } from "react";

export function ConfirmAction({ label, title, description, variant = "secondary", children }: {
  label: string; title: string; description: string; variant?: "primary" | "secondary"; children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => dialog.current?.close();

  return <div>
    <button ref={launcher} type="button" className={`button button-${variant}`} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>{label}</button>
    <dialog ref={dialog} className="confirm-dialog panel" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      onClose={() => launcher.current?.focus()} onSubmit={close}>
      <div className="p-5 sm:p-6">
        <h3 id={`${id}-title`} className="text-lg font-semibold tracking-tight">{title}</h3>
        <p id={`${id}-description`} className="mt-2 text-sm leading-relaxed text-muted">{description}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button type="button" className="button button-secondary" onClick={close}>Cancel</button>
          {children}
        </div>
      </div>
    </dialog>
  </div>;
}
