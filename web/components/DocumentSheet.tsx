import { StatusChip } from "@/components/StatusChip";
import { tableHead, tableWrap } from "@/lib/ui";

export type SheetFact = { label: string; value: string };
export type SheetLine = {
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  taxRatePercent?: number;
};

export function kc(value: number) {
  return `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 2 }).format(value)} Kč`;
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("cs-CZ");
}

export function DocumentSheet({
  title,
  status,
  statusLabel,
  facts,
  notes,
  lines,
  showTax,
  total,
  extra,
}: {
  title?: string;
  status?: string;
  statusLabel?: string;
  facts: SheetFact[];
  notes?: string | null;
  lines?: SheetLine[];
  showTax?: boolean;
  total?: string;
  extra?: React.ReactNode;
}) {
  return (
    <article className="space-y-6 rounded-xl border border-line bg-paper p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {title && <h2 className="text-lg font-medium text-ink">{title}</h2>}
        </div>
        {status && statusLabel && <StatusChip status={status} label={statusLabel} />}
      </div>

      <dl className="grid gap-3 sm:grid-cols-2">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="text-[11px] font-semibold uppercase tracking-widest text-muted">{fact.label}</dt>
            <dd className="mt-1 text-sm text-ink">{fact.value || "—"}</dd>
          </div>
        ))}
      </dl>

      {notes && <p className="whitespace-pre-wrap text-sm text-ink">{notes}</p>}

      {lines && (
        <>
          <ul className="space-y-3 sm:hidden">
            {lines.map((line, index) => (
              <li key={index} className="border-t border-line pt-3 text-sm">
                <p className="text-ink">{line.description}</p>
                <p className="mt-1 text-muted">
                  {line.quantity} × {kc(line.unitPrice)}
                  {showTax ? ` · DPH ${line.taxRatePercent ?? 0} %` : ""}
                </p>
                <p className="tabular-nums text-ink">{kc(line.lineTotal)}</p>
              </li>
            ))}
          </ul>
          <div className={`hidden sm:block ${tableWrap}`}>
            <table className="w-full text-left text-sm">
              <thead className={tableHead}>
                <tr>
                  <th className="px-3 py-2">Popis</th>
                  <th className="px-3 py-2">Množství</th>
                  <th className="px-3 py-2">Cena za kus</th>
                  {showTax && <th className="px-3 py-2">DPH</th>}
                  <th className="px-3 py-2">Celkem</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index} className="border-t border-line">
                    <td className="px-3 py-2 text-ink">{line.description}</td>
                    <td className="px-3 py-2 tabular-nums text-ink">{line.quantity}</td>
                    <td className="px-3 py-2 tabular-nums text-ink">{kc(line.unitPrice)}</td>
                    {showTax && <td className="px-3 py-2 tabular-nums text-ink">{line.taxRatePercent ?? 0} %</td>}
                    <td className="px-3 py-2 tabular-nums text-ink">{kc(line.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {extra}

      {total && (
        <p className="text-right text-sm text-muted">
          Celkem <span className="ml-2 text-2xl font-semibold tabular-nums text-ink">{total}</span>
        </p>
      )}
    </article>
  );
}
