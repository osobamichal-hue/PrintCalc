"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { btnPrimary, btnSecondary } from "@/lib/ui";

export type SourceItem = { id: number; primary: string; secondary?: string };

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
          <button type="button" onClick={() => onConfirm(selected, detailed)} className={btnPrimary}>
            Vytvořit a otevřít
          </button>
        </>
      }
    >
      {error && <StatusBanner message={error} />}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        {extra}
        {showDetailed && (
          <label className="flex items-center gap-2 pb-1 text-sm text-zinc-600 dark:text-zinc-300">
            <input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} />
            Detailní řádky
          </label>
        )}
      </div>
      <div className="max-h-64 overflow-y-auto rounded border border-zinc-200 dark:border-zinc-800">
        {items.map((row) => (
          <label
            key={row.id}
            className="flex cursor-pointer items-center gap-2 border-b border-zinc-200 px-2 py-1.5 text-sm hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50"
          >
            <input
              type="checkbox"
              checked={selected.includes(row.id)}
              onChange={(e) => {
                if (e.target.checked) setSelected((current) => [...current, row.id]);
                else setSelected((current) => current.filter((id) => id !== row.id));
              }}
            />
            <span className="font-mono text-zinc-500">{row.primary}</span>
            {row.secondary && <span>{row.secondary}</span>}
          </label>
        ))}
        {items.length === 0 && <p className="px-2 py-3 text-sm text-zinc-500">Nic k převzetí.</p>}
      </div>
    </Modal>
  );
}
