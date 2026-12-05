"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { SourcePickDialog } from "@/components/SourcePickDialog";
import { SplitButton } from "@/components/SplitButton";
import { StatusChip } from "@/components/StatusChip";
import { DocumentBoard } from "@/components/DocumentBoard";
import { ViewSwitch } from "@/components/ui/FilterBar";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiUrl, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { INVOICE_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass, linkAction, linkDanger, linkMuted, tableBody, tableHead, tableWrap } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

type InvRow = {
  id: number;
  number: string;
  customerId: number;
  customerName: string;
  status: string;
  totalAmount: number;
  issueDate: string;
};

type SourceKind = "orders" | "quotes" | "calculations";

type InvoiceNumbering = {
  prefix: string;
  series: string[];
  useSeparator: boolean;
  digits: number;
  nextBySeries: Record<string, number>;
};

function parsedNextNumber(value: string) {
  const parsed = parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function formatInvoiceNumber(prefix: string, value: string, numbering: InvoiceNumbering | null) {
  const parsed = parsedNextNumber(value);
  if (!prefix || !numbering || parsed == null) return "";
  const digits = Math.min(3, Math.max(1, numbering.digits || 3));
  return `${prefix}${numbering.useSeparator ? "-" : ""}${String(parsed).padStart(digits, "0")}`;
}

function InvoiceSeriesFields({
  numbering,
  series,
  nextNumber,
  onSeries,
  onNext,
}: {
  numbering: InvoiceNumbering | null;
  series: string;
  nextNumber: string;
  onSeries: (value: string) => void;
  onNext: (value: string) => void;
}) {
  const preview = formatInvoiceNumber(series, nextNumber, numbering);
  return (
    <>
      <label className={labelClass}>
        Řada
        <select className={inputClass} value={series} onChange={(e) => onSeries(e.target.value)}>
          {(numbering?.series ?? [series || "INV"]).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Další číslo
        <input
          type="number"
          min={1}
          className={inputClass}
          value={nextNumber}
          onChange={(e) => onNext(e.target.value)}
        />
      </label>
      {preview && <p className="self-end pb-2 text-xs text-muted">Příští faktura: {preview}</p>}
    </>
  );
}

export default function InvoicesPage() {
  const router = useRouter();
  const [items, setItems] = useState<InvRow[]>([]);
  const [orders, setOrders] = useState<{ id: number; number: string; title: string; totalAmount: number }[]>([]);
  const [quotes, setQuotes] = useState<{ id: number; number: string; title: string; totalAmount: number }[]>([]);
  const [calcs, setCalcs] = useState<{ id: number; title: string; totalWithMargin: number }[]>([]);
  const [customers, setCustomers] = useState<Lookups["customers"]>([]);
  const [blankOpen, setBlankOpen] = useState(false);
  const [source, setSource] = useState<SourceKind | null>(null);
  const [blankCustomer, setBlankCustomer] = useState<number | "">("");
  const [dueDays, setDueDays] = useState(14);
  const [payment, setPayment] = useState("Převodem");
  const [numbering, setNumbering] = useState<InvoiceNumbering | null>(null);
  const [series, setSeries] = useState("");
  const [nextNumber, setNextNumber] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [invoiceRows, orderRows, quoteRows, calcRows, lookups, numbers] = await Promise.all([
        apiJson<InvRow[]>("/api/invoices"),
        apiJson<{ id: number; number: string; title: string; totalAmount: number }[]>("/api/orders"),
        apiJson<{ id: number; number: string; title: string; totalAmount: number }[]>("/api/quotes"),
        apiJson<{ id: number; title: string; customerId: number | null; totalWithMargin: number }[]>("/api/calculations"),
        apiJson<Lookups>("/api/lookups"),
        apiJson<InvoiceNumbering>("/api/invoice-numbering"),
      ]);
      setItems(invoiceRows);
      setOrders(orderRows);
      setQuotes(quoteRows);
      setCalcs(calcRows);
      setCustomers(lookups.customers);
      setNumbering(numbers);
      setSeries((current) =>
        current && numbers.series.some((item) => item.toUpperCase() === current.toUpperCase()) ? current : numbers.prefix
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!numbering || !series) return;
    setNextNumber(String(numbering.nextBySeries[series] ?? ""));
  }, [numbering, series]);

  async function createBlank() {
    setMsg(null);
    if (blankCustomer === "") {
      setMsg("Vyberte odběratele.");
      return;
    }
    try {
      const res = await apiJson<{ id: number }>("/api/invoices", {
        method: "POST",
        body: JSON.stringify({
          customerId: blankCustomer,
          dueDays,
          paymentMethod: payment,
          invoiceNumberPrefix: series || null,
          nextNumber: parsedNextNumber(nextNumber),
          lines: null,
        }),
      });
      router.push(`/invoices/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function createFrom(kind: SourceKind, ids: number[], detailed: boolean) {
    setMsg(null);
    if (ids.length === 0) {
      setMsg("Vyberte položky ze seznamu.");
      return;
    }
    const endpoints: Record<SourceKind, { path: string; key: string }> = {
      orders: { path: "/api/invoices/from-orders", key: "orderIds" },
      quotes: { path: "/api/invoices/from-quotes", key: "quoteIds" },
      calculations: { path: "/api/invoices/from-calculations", key: "calculationIds" },
    };
    const { path, key } = endpoints[kind];
    try {
      const res = await apiJson<{ id: number }>(path, {
        method: "POST",
        body: JSON.stringify({
          [key]: ids,
          detailed,
          dueDays,
          paymentMethod: payment,
          invoiceNumberPrefix: series || null,
          nextNumber: parsedNextNumber(nextNumber),
        }),
      });
      router.push(`/invoices/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function markPaid(id: number, totalAmount: number) {
    try {
      await apiVoid(`/api/invoices/${id}/mark-paid`, {
        method: "PATCH",
        body: JSON.stringify({ paidAmount: totalAmount }),
      });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function del(id: number) {
    if (!confirm("Smazat fakturu?")) return;
    try {
      await apiVoid(`/api/invoices/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  const sourceItems =
    source === "orders"
      ? orders.map((row) => ({ id: row.id, primary: documentHeading("order", row.number), secondary: row.title, amount: `${row.totalAmount} Kč` }))
      : source === "quotes"
        ? quotes.map((row) => ({ id: row.id, primary: documentHeading("quote", row.number), secondary: row.title, amount: `${row.totalAmount} Kč` }))
        : calcs.map((row) => ({ id: row.id, primary: `#${row.id}`, secondary: row.title, amount: `${row.totalWithMargin} Kč` }));

  const sourceTitle =
    source === "orders" ? "Převzít ze zakázek" : source === "quotes" ? "Převzít z nabídek" : "Převzít z kalkulací";

  return (
    <div className="space-y-4">
      <PageHeader title="Faktury" description={`${items.filter((row) => row.status !== "Paid" && row.status !== "Cancelled").length} neuhrazených`}>
        <ViewSwitch
          value={view}
          onChange={setView}
          options={[
            { id: "board", label: "Nástěnka" },
            { id: "list", label: "Seznam" },
          ]}
        />
        <SplitButton
          label="Nová faktura"
          onClick={() => {
            setBlankCustomer("");
            setMsg(null);
            setBlankOpen(true);
          }}
          items={[
            { label: "Ze zakázek", onClick: () => { setMsg(null); setSource("orders"); } },
            { label: "Z nabídek", onClick: () => { setMsg(null); setSource("quotes"); } },
            { label: "Z kalkulací", onClick: () => { setMsg(null); setSource("calculations"); } },
          ]}
        />
      </PageHeader>

      {msg && !blankOpen && !source && <StatusBanner message={msg} />}

      {view === "board" ? (
        <>
          <DocumentBoard
            columns={[
              { key: "Draft", label: INVOICE_STATUS.Draft },
              { key: "Issued", label: INVOICE_STATUS.Issued },
              { key: "Overdue", label: INVOICE_STATUS.Overdue },
              { key: "Paid", label: INVOICE_STATUS.Paid },
            ]}
            items={items.filter((row) => row.status !== "Cancelled")}
            status={(invoice) => invoice.status}
            renderCard={(invoice) => (
              <Link href={`/invoices/${invoice.id}?view=1`} className={`${cardClass} block p-3 transition-colors duration-150 hover:border-accent`}>
                <div className="font-display text-sm font-semibold text-ink">{documentHeading("invoice", invoice.number)}</div>
                <div className="mt-1 truncate text-xs text-muted">{invoice.customerName}</div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <StatusChip status={invoice.status} label={INVOICE_STATUS[invoice.status] ?? invoice.status} />
                  <span className="font-display text-sm tabular-nums text-ink">{invoice.totalAmount} Kč</span>
                </div>
              </Link>
            )}
          />
          {items.some((row) => row.status === "Cancelled") && (
            <p className="text-xs text-muted">Zrušené faktury jsou v seznamu.</p>
          )}
        </>
      ) : (
      <div className={tableWrap}>
        <table className="w-full text-left text-sm">
          <thead className={tableHead}>
            <tr>
              <th className="px-3 py-2">Číslo</th>
              <th className="px-3 py-2">Zákazník</th>
              <th className="px-3 py-2">Částka</th>
              <th className="px-3 py-2">Stav</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className={tableBody}>
            {items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-muted">
                  Žádné faktury.
                </td>
              </tr>
            ) : (
              items.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-[var(--row-hover)]">
                  <td className="px-3 py-2 font-mono text-muted">{documentHeading("invoice", invoice.number)}</td>
                  <td className="px-3 py-2 text-ink">{invoice.customerName}</td>
                  <td className="px-3 py-2">{invoice.totalAmount} Kč</td>
                  <td className="px-3 py-2">
                    <StatusChip status={invoice.status} label={INVOICE_STATUS[invoice.status] ?? invoice.status} />
                  </td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-2">
                    {invoice.status !== "Paid" && invoice.status !== "Cancelled" && (
                      <button
                        type="button"
                        className="text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                        onClick={() => void markPaid(invoice.id, invoice.totalAmount)}
                      >
                        Uhrazena
                      </button>
                    )}
                    <Link href={`/invoices/${invoice.id}?view=1`} className={linkAction}>
                      Prohlédnout
                    </Link>
                    <Link href={`/invoices/${invoice.id}`} className={linkMuted}>
                      Upravit
                    </Link>
                    <a href={apiUrl(`/api/invoices/${invoice.id}/pdf`)} target="_blank" rel="noreferrer" className={linkMuted}>
                      PDF
                    </a>
                    <a href={apiUrl(`/api/invoices/${invoice.id}/csv`)} download className={linkMuted}>
                      CSV
                    </a>
                    <button type="button" className={linkDanger} onClick={() => void del(invoice.id)}>
                      Smazat
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      )}

      <Modal
        open={blankOpen}
        onClose={() => setBlankOpen(false)}
        title="Nová faktura"
        size="md"
        footer={
          <>
            <button type="button" onClick={() => setBlankOpen(false)} className={btnSecondary}>
              Zrušit
            </button>
            <button type="button" onClick={() => void createBlank()} className={btnPrimary}>
              Otevřít
            </button>
          </>
        }
      >
        {msg && blankOpen && <StatusBanner message={msg} />}
        <div className="space-y-3">
          <label className={labelClass}>
            Odběratel
            <div className="mt-1">
              <CustomerSelect customers={customers} value={blankCustomer} onChange={setBlankCustomer} />
            </div>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClass}>
              Splatnost (dny)
              <input type="number" className={inputClass} value={dueDays} onChange={(e) => setDueDays(parseInt(e.target.value, 10) || 14)} />
            </label>
            <label className={labelClass}>
              Platba
              <input className={inputClass} value={payment} onChange={(e) => setPayment(e.target.value)} />
            </label>
          </div>
          <InvoiceSeriesFields
            numbering={numbering}
            series={series}
            nextNumber={nextNumber}
            onSeries={(value) => {
              setSeries(value);
              setNextNumber(String(numbering?.nextBySeries[value] ?? ""));
            }}
            onNext={setNextNumber}
          />
        </div>
      </Modal>

      <SourcePickDialog
        open={source !== null}
        title={sourceTitle}
        error={msg && source ? msg : null}
        items={source ? sourceItems : []}
        extra={
          <div className="flex flex-wrap gap-3">
            <label className={labelClass}>
              Splatnost (dny)
              <input type="number" className={`${inputClass} w-24`} value={dueDays} onChange={(e) => setDueDays(parseInt(e.target.value, 10) || 14)} />
            </label>
            <label className={labelClass}>
              Platba
              <input className={inputClass} value={payment} onChange={(e) => setPayment(e.target.value)} />
            </label>
            <InvoiceSeriesFields
              numbering={numbering}
              series={series}
              nextNumber={nextNumber}
              onSeries={(value) => {
                setSeries(value);
                setNextNumber(String(numbering?.nextBySeries[value] ?? ""));
              }}
              onNext={setNextNumber}
            />
          </div>
        }
        onClose={() => setSource(null)}
        onConfirm={(ids, detailed) => {
          if (source) void createFrom(source, ids, detailed);
        }}
      />
    </div>
  );
}
