"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiStatus } from "@/components/ApiStatus";
import { StockAlertsPanel } from "@/components/StockAlertsPanel";
import { StatusChip } from "@/components/StatusChip";
import { apiJson } from "@/lib/api";
import { INVOICE_STATUS, ORDER_STATUS, QUOTE_STATUS } from "@/lib/status";
import { btnPrimary, linkAction } from "@/lib/ui";

type QuoteRow = { id: number; number: string; title: string; status: string; totalAmount: number };
type OrderRow = { id: number; number: string; title: string; status: string; totalAmount: number };
type InvoiceRow = { id: number; number: string; status: string; totalAmount: number; customerName: string };

const openQuote = new Set(["Draft", "Sent"]);
const openOrder = new Set(["Draft", "Confirmed", "InProduction"]);
const openInvoice = new Set(["Draft", "Issued", "Overdue"]);

export default function Home() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [q, o, i] = await Promise.all([
        apiJson<QuoteRow[]>("/api/quotes"),
        apiJson<OrderRow[]>("/api/orders"),
        apiJson<InvoiceRow[]>("/api/invoices"),
      ]);
      setQuotes(q);
      setOrders(o);
      setInvoices(i);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openQuotes = quotes.filter((row) => openQuote.has(row.status)).slice(0, 5);
  const openOrders = orders.filter((row) => openOrder.has(row.status)).slice(0, 5);
  const openInvoices = invoices.filter((row) => openInvoice.has(row.status)).slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">Přehled</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Kalkulaci, nabídku, zakázku i fakturu lze založit samostatně. Vazba se objeví jen tam, kde doklad na jiný navazuje.
          </p>
        </div>
        <Link href="/calculations?new=1" className={btnPrimary}>
          Nová kalkulace
        </Link>
      </div>

      <ApiStatus />
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard href="/quotes" label="Rozpracované nabídky" value={quotes.filter((row) => openQuote.has(row.status)).length} />
        <SummaryCard href="/orders" label="Rozpracované zakázky" value={orders.filter((row) => openOrder.has(row.status)).length} />
        <SummaryCard href="/invoices" label="Neuhrazené faktury" value={invoices.filter((row) => openInvoice.has(row.status)).length} />
      </div>

      <StockAlertsPanel />

      <div className="grid gap-4 lg:grid-cols-3">
        <WorkList
          title="Nabídky"
          href="/quotes"
          empty="Žádná rozpracovaná nabídka."
          rows={openQuotes.map((row) => ({
            key: row.id,
            href: `/quotes/${row.id}`,
            title: row.number,
            detail: row.title,
            amount: row.totalAmount,
            status: row.status,
            statusLabel: QUOTE_STATUS[row.status] ?? row.status,
          }))}
        />
        <WorkList
          title="Zakázky"
          href="/orders"
          empty="Žádná rozpracovaná zakázka."
          rows={openOrders.map((row) => ({
            key: row.id,
            href: `/orders/${row.id}`,
            title: row.number,
            detail: row.title,
            amount: row.totalAmount,
            status: row.status,
            statusLabel: ORDER_STATUS[row.status] ?? row.status,
          }))}
        />
        <WorkList
          title="Faktury"
          href="/invoices"
          empty="Žádná neuhrazená faktura."
          rows={openInvoices.map((row) => ({
            key: row.id,
            href: `/invoices/${row.id}`,
            title: row.number,
            detail: row.customerName,
            amount: row.totalAmount,
            status: row.status,
            statusLabel: INVOICE_STATUS[row.status] ?? row.status,
          }))}
        />
      </div>

      <p className="text-sm text-muted">
        <Link href="/statistics" className={linkAction}>
          Podrobné statistiky
        </Link>
      </p>
    </div>
  );
}

function SummaryCard({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="rounded-xl border border-line px-4 py-3 transition-colors duration-150 hover:border-accent">
      <div className="text-2xl font-semibold text-ink">{value}</div>
      <div className="text-sm text-muted">{label}</div>
    </Link>
  );
}

function WorkList({
  title,
  href,
  empty,
  rows,
}: {
  title: string;
  href: string;
  empty: string;
  rows: { key: number; href: string; title: string; detail: string; amount: number; status: string; statusLabel: string }[];
}) {
  return (
    <section className="rounded-xl border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <Link href={href} className={linkAction}>
          Vše
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.key}>
              <Link href={row.href} className="flex items-start justify-between gap-2 rounded-lg px-1 py-1 transition-colors duration-150 hover:bg-[var(--row-hover)]">
                <span>
                  <span className="block font-mono text-sm text-ink">{row.title}</span>
                  <span className="block text-xs text-muted">{row.detail}</span>
                </span>
                <span className="text-right">
                  <StatusChip status={row.status} label={row.statusLabel} />
                  <span className="mt-1 block text-xs text-muted">{row.amount} Kč</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
