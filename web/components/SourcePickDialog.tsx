"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { btnPrimary, btnSecondary } from "@/lib/ui";

export type SourceItem = { id: number; primary: string; secondary?: string; amount?: string };

export function SourcePickDialog({
  open,
  title,
  items,
  showDetailed = true,
  error,
  extra,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  items: SourceItem[];
  showDetailed?: boolean;
  error?: string | null;
  extra?: React.ReactNode;
  onClose: () => void;
  onConfirm: (ids: number[], detailed: boolean) => void;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [detailed, setDetailed] = useState(true);

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    setDetailed(true);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Zrušit
          </button>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={() => onConfirm(selected, detailed)}
            className={`${btnPrimary} disabled:opacity-50`}
          >
            {selected.length > 0 ? `Vytvořit (${selected.length})` : "Vytvořit"}
          </button>
        </>
      }
    >
      {error && <StatusBanner message={error} />}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        {extra}
        {showDetailed && (
          <label className="flex items-center gap-2 pb-1 text-sm text-ink">
            <input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} />
            Rozepsat na jednotlivé položky
          </label>
        )}
      </div>
      <div className="max-h-72 overflow-y-auto rounded-lg border border-line">
        {items.map((row) => (
          <label
            key={row.id}
            className="flex cursor-pointer items-center gap-3 border-b border-line px-3 py-2 text-sm last:border-b-0 hover:bg-[var(--row-hover)]"
          >
            <input
              type="checkbox"
              checked={selected.includes(row.id)}
              onChange={(e) => {
                if (e.target.checked) setSelected((current) => [...current, row.id]);
                else setSelected((current) => current.filter((id) => id !== row.id));
              }}
            />
            <span className="w-28 shrink-0 font-mono text-muted">{row.primary}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{row.secondary}</span>
            {row.amount && <span className="shrink-0 tabular-nums text-muted">{row.amount}</span>}
          </label>
        ))}
        {items.length === 0 && <p className="px-3 py-4 text-sm text-muted">Nic k převzetí.</p>}
      </div>
    </Modal>
  );
}
