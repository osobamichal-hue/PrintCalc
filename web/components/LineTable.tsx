"use client";

import { fieldClass, linkAction, linkDanger, tableHead, tableWrap } from "@/lib/ui";

export type EditableLine = {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  taxRatePercent?: number;
};

export function LineTable({
  lines,
  onChange,
  onRemove,
  onAdd,
  showTax,
}: {
  lines: EditableLine[];
  onChange: (index: number, patch: Partial<EditableLine>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  showTax?: boolean;
}) {
  const total = lines.reduce((sum, line) => sum + (Number(line.lineTotal) || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-ink">Položky</h2>
        <button type="button" onClick={onAdd} className={linkAction}>
          + řádek
        </button>
      </div>

      <ul className="space-y-3 sm:hidden">
        {lines.map((line, index) => (
          <li key={line.id} className="space-y-2 rounded-lg border border-line p-3">
            <label className="block text-[13px] text-muted">
              Popis
              <input className={`${fieldClass} mt-1`} value={line.description} onChange={(e) => onChange(index, { description: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[13px] text-muted">
                Množství
                <input type="number" className={`${fieldClass} mt-1`} value={line.quantity} onChange={(e) => onChange(index, { quantity: parseFloat(e.target.value) || 0 })} />
              </label>
              <label className="block text-[13px] text-muted">
                Cena za kus
                <input type="number" className={`${fieldClass} mt-1`} value={line.unitPrice} onChange={(e) => onChange(index, { unitPrice: parseFloat(e.target.value) || 0 })} />
              </label>
              {showTax && (
                <label className="block text-[13px] text-muted">
                  DPH %
                  <input type="number" className={`${fieldClass} mt-1`} value={line.taxRatePercent ?? 0} onChange={(e) => onChange(index, { taxRatePercent: parseFloat(e.target.value) || 0 })} />
                </label>
              )}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="tabular-nums text-ink">{line.lineTotal} Kč</span>
              <button type="button" className={linkDanger} onClick={() => onRemove(index)}>
                Odebrat
              </button>
            </div>
          </li>
        ))}
      </ul>

      <div className={`hidden sm:block ${tableWrap}`}>
        <table className="w-full text-left text-sm">
          <thead className={tableHead}>
            <tr>
              <th className="px-3 py-2">Popis</th>
              <th className="w-28 px-3 py-2">Množství</th>
              <th className="w-36 px-3 py-2">Cena za kus</th>
              {showTax && <th className="w-24 px-3 py-2">DPH %</th>}
              <th className="w-28 px-3 py-2">Celkem</th>
              <th className="w-10 px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={line.id} className="border-t border-line">
                <td className="px-2 py-2">
                  <input aria-label="Popis" className={fieldClass} value={line.description} onChange={(e) => onChange(index, { description: e.target.value })} />
                </td>
                <td className="px-2 py-2">
                  <input aria-label="Množství" type="number" className={fieldClass} value={line.quantity} onChange={(e) => onChange(index, { quantity: parseFloat(e.target.value) || 0 })} />
                </td>
                <td className="px-2 py-2">
                  <input aria-label="Cena za kus" type="number" className={fieldClass} value={line.unitPrice} onChange={(e) => onChange(index, { unitPrice: parseFloat(e.target.value) || 0 })} />
                </td>
                {showTax && (
                  <td className="px-2 py-2">
                    <input aria-label="DPH procent" type="number" className={fieldClass} value={line.taxRatePercent ?? 0} onChange={(e) => onChange(index, { taxRatePercent: parseFloat(e.target.value) || 0 })} />
                  </td>
                )}
                <td className="px-3 py-2 tabular-nums text-ink">{line.lineTotal} Kč</td>
                <td className="px-2 py-2">
                  <button type="button" className={linkDanger} onClick={() => onRemove(index)} aria-label="Odebrat řádek">
                    ×
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-right text-sm text-muted">
        Celkem <span className="ml-2 text-lg font-semibold tabular-nums text-ink">{total} Kč</span>
      </p>
    </div>
  );
}
