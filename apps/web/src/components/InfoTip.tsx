"use client";

import { useId, useState } from "react";

export function InfoTip({
  label,
  children,
}: {
  label: string;
  children: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span className="info-tip">
      <span>{label}</span>
      <button
        type="button"
        className="info-tip-btn"
        aria-label={`About ${label}`}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
      >
        i
      </button>
      {open ? (
        <span id={id} role="tooltip" className="info-tip-bubble">
          {children}
        </span>
      ) : null}
    </span>
  );
}
