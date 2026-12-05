import type { ReactNode } from "react";

export function DocumentBoard<T extends { id: number }>({
  columns,
  items,
  status,
  renderCard,
}: {
  columns: { key: string; label: string }[];
  items: T[];
  status: (item: T) => string;
  renderCard: (item: T) => ReactNode;
}) {
  return (
    <div className={`grid gap-3 ${columns.length > 4 ? "xl:grid-cols-5" : "md:grid-cols-2 xl:grid-cols-4"}`}>
      {columns.map((column) => {
        const rows = items.filter((item) => status(item) === column.key);
        return (
          <section key={column.key} className="min-w-0 rounded-2xl bg-line/40 p-2">
            <h2 className="mb-2 flex items-center justify-between px-1 text-sm font-medium text-ink">
              {column.label}
              <span className="rounded-full bg-paper px-2 py-0.5 text-xs tabular-nums text-muted">{rows.length}</span>
            </h2>
            <div className="space-y-2">
              {rows.length === 0 && <p className="px-1 py-2 text-xs text-muted">Žádná</p>}
              {rows.map((row) => (
                <div key={row.id}>{renderCard(row)}</div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function formatMaterial(grams: number | null | undefined) {
  if (grams == null || grams <= 0) return null;
  if (grams >= 1000) return `${(grams / 1000).toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} kg`;
  return `${Math.round(grams).toLocaleString("cs-CZ")} g`;
}
