"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatusChip } from "@/components/StatusChip";
import { apiJson } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { ORDER_STATUS } from "@/lib/status";
import { btnPrimary, cardClass, linkAction } from "@/lib/ui";

type QuoteRow = { id: number; number: string; title: string; status: string; totalAmount: number };
type OrderRow = { id: number; number: string; title: string; customerName: string; status: string; totalAmount: number };
type InvoiceRow = { id: number; number: string; status: string; totalAmount: number; customerName: string; issueDate: string };
type MonthPoint = { label: string; invoices: number; paid: number };
type Alert = { kind: string; filamentTypeName: string; message: string };

const openOrder = new Set(["Draft", "Confirmed", "InProduction"]);

export default function Home() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [printers, setPrinters] = useState(0);
  const [printing, setPrinting] = useState(0);
  const [months, setMonths] = useState<MonthPoint[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [q, o, i, p, stats, stock] = await Promise.all([
        apiJson<QuoteRow[]>("/api/quotes"),
        apiJson<OrderRow[]>("/api/orders"),
        apiJson<InvoiceRow[]>("/api/invoices"),
        apiJson<{ id: number; shopStatus: string }[]>("/api/workshop"),
        apiJson<{ monthlyTrend: MonthPoint[] }>("/api/statistics/dashboard?months=6"),
        apiJson<Alert[]>("/api/stock/alerts"),
      ]);
      setQuotes(q);
      setOrders(o);
      setInvoices(i);
      setPrinters(p.length);
      setPrinting(p.filter((row) => row.shopStatus === "Printing").length);
      setMonths(stats.monthlyTrend ?? []);
      setAlerts(stock);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const now = new Date();
  const thisMonth = invoices.filter((row) => {
    const date = new Date(row.issueDate);
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear() && row.status !== "Cancelled";
  });
  const invoiced = thisMonth.reduce((sum, row) => sum + row.totalAmount, 0);
  const paid = thisMonth.filter((row) => row.status === "Paid").reduce((sum, row) => sum + row.totalAmount, 0);
  const activeOrders = orders.filter((row) => openOrder.has(row.status));
  const lowStock = alerts.filter((row) => row.kind === "LowStock");
  const waitingQuotes = quotes.filter((row) => row.status === "Sent").slice(0, 3);
  const overdue = invoices.filter((row) => row.status === "Overdue").slice(0, 3);
  const today = now.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Přehled</h1>
          <p className="mt-1 text-sm text-muted">
            {today}
            {printers > 0 ? ` · ${printers} ${printers === 1 ? "tiskárna" : printers >= 2 && printers <= 4 ? "tiskárny" : "tiskáren"} v evidenci` : ""}
            {printing > 0 ? `, ${printing} tiskne` : ""}
          </p>
        </div>
        <Link href="/orders" className={btnPrimary}>
          Nová zakázka
        </Link>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi href="/orders" label="Aktivní zakázky" value={String(activeOrders.length)} />
        <Kpi href="/invoices" label="Tržby tento měsíc" value={kc(invoiced)} detail={`z toho ${kc(paid)} uhrazeno`} />
        <Kpi href="/printers" label="Tiskárny" value={String(printers)} detail="v evidenci" />
        <Kpi href="/filaments" label="Dochází materiál" value={String(lowStock.length)} detail={lowStock.length > 0 ? "pod minimem" : "zásoba v pořádku"} warn={lowStock.length > 0} />
      </div>

      <section className={`${cardClass} p-4`}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-ink">Tržby po měsících</h2>
          <Link href="/statistics" className={linkAction}>
            Statistiky
          </Link>
        </div>
        <MonthBars points={months} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <section className={`${cardClass} overflow-hidden`}>
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="font-display text-base font-semibold text-ink">Zakázky k vyřízení</h2>
            <Link href="/orders" className={linkAction}>
              Všechny zakázky
            </Link>
          </div>
          {activeOrders.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted">Žádná otevřená zakázka.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-y border-line bg-page text-[11px] uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Zakázka</th>
                    <th className="px-4 py-2 font-medium">Zákazník</th>
                    <th className="px-4 py-2 font-medium">Stav</th>
                    <th className="px-4 py-2 text-right font-medium">Cena</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {activeOrders.slice(0, 8).map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--row-hover)]">
                      <td className="px-4 py-3">
                        <Link href={`/orders/${row.id}`} className="font-medium text-ink hover:text-accent">
                          {documentHeading("order", row.number)}
                        </Link>
                        <div className="text-xs text-muted">{row.title}</div>
                      </td>
                      <td className="px-4 py-3 text-muted">{row.customerName}</td>
                      <td className="px-4 py-3">
                        <StatusChip status={row.status} label={ORDER_STATUS[row.status] ?? row.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-display tabular-nums">{kc(row.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={`${cardClass} p-4`}>
          <h2 className="font-display text-base font-semibold text-ink">Upozornění</h2>
          {overdue.length === 0 && lowStock.length === 0 && waitingQuotes.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nic nevyžaduje pozornost.</p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {overdue.map((row) => (
                <li key={`inv-${row.id}`}>
                  <Link href={`/invoices/${row.id}?view=1`} className="font-medium text-ink hover:text-accent">
                    {documentHeading("invoice", row.number)} po splatnosti
                  </Link>
                  <p className="text-xs text-muted">
                    {row.customerName} · {kc(row.totalAmount)}
                  </p>
                </li>
              ))}
              {lowStock.slice(0, 3).map((row) => (
                <li key={row.message}>
                  <Link href="/filaments" className="font-medium text-ink hover:text-accent">
                    {row.filamentTypeName} dochází
                  </Link>
                  <p className="text-xs text-muted">{row.message}</p>
                </li>
              ))}
              {waitingQuotes.map((row) => (
                <li key={`q-${row.id}`}>
                  <Link href={`/quotes/${row.id}?view=1`} className="font-medium text-ink hover:text-accent">
                    {documentHeading("quote", row.number)} čeká na odpověď
                  </Link>
                  <p className="text-xs text-muted">{row.title}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Kpi({
  href,
  label,
  value,
  detail,
  warn,
}: {
  href: string;
  label: string;
  value: string;
  detail?: string;
  warn?: boolean;
}) {
  return (
    <Link href={href} className={`${cardClass} block px-4 py-3 transition-colors duration-150 hover:border-accent`}>
      <div className="text-sm text-muted">{label}</div>
      <div className={`font-display mt-1 text-2xl font-semibold tabular-nums ${warn ? "text-accent-text" : "text-ink"}`}>{value}</div>
      {detail && <div className="mt-1 text-xs text-muted">{detail}</div>}
    </Link>
  );
}

function MonthBars({ points }: { points: MonthPoint[] }) {
  const max = Math.max(1, ...points.map((point) => point.invoices));
  if (points.length === 0) return <p className="text-sm text-muted">Za zvolené období nejsou tržby.</p>;
  return (
    <div className="flex h-36 items-end gap-2">
      {points.map((point) => (
        <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex h-28 w-full items-end">
            <div
              className="w-full rounded-t-md bg-accent"
              style={{ height: `${Math.max(4, (point.invoices / max) * 100)}%` }}
              title={`${point.label}: ${kc(point.invoices)}, uhrazeno ${kc(point.paid)}`}
            />
          </div>
          <span className="w-full truncate text-center text-[11px] text-muted">{point.label}</span>
        </div>
      ))}
    </div>
  );
}

function kc(value: number) {
  return `${new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(value)} Kč`;
}
