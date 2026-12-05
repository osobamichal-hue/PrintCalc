"use client";

import { useEffect, useRef, useState } from "react";

type Item = { label: string; onClick: () => void };

export function SplitButton({ label, onClick, items }: { label: string; onClick: () => void; items: Item[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex">
      <button type="button" onClick={onClick} className="rounded-l-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition-colors duration-150 hover:brightness-110">
        {label}
      </button>
      <button
        type="button"
        aria-label="Převzít z jiného dokladu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rounded-r-lg border-l border-accent/30 bg-accent px-2.5 text-sm font-medium text-accent-ink transition-colors duration-150 hover:brightness-110"
      >
        ▾
      </button>
      {open && (
            <div className="absolute right-0 top-full z-20 mt-1 min-w-[16rem] rounded-lg border border-line bg-paper py-1 shadow-md dark:bg-wash">
          <p className="px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">Převzít z…</p>
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className="block w-full px-3 py-2 text-left text-sm text-ink hover:bg-[var(--row-hover)]"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
