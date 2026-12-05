"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { DocumentChain } from "@/components/DocumentChain";
import { formatDate, kc } from "@/components/DocumentSheet";
import { LineTable } from "@/components/LineTable";
import { apiJson, apiUrl, apiVoid } from "@/lib/api";
import { czechDocumentLabel, documentHeading } from "@/lib/documents";
import { INVOICE_STATUS, isFinishedDocument } from "@/lib/status";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass } from "@/lib/ui";
import type { Customer, Lookups } from "@/lib/types";

type Line = {
  id: number;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRatePercent: number;
  lineTotal: number;
  sourceCalculationId: number | null;
  sourceOrderId: number | null;
  sourceOrderLineId: number | null;
};

type Detail = {
  id: number;
  number: string;
  customerId: number;
  customerName: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  issueDate: string;
  dueDate: string | null;
  paymentMethod: string | null;
  notes: string | null;
  lines: Line[];
};

const statuses = ["Draft", "Issued", "Paid", "Overdue", "Cancelled"] as const;

export default function InvoiceDetailPage() {
  const params = useParams();
  const id = parseInt(String(params.id), 10);
  const [data, setData] = useState<Detail | null>(null);
  const [customers, setCustomers] = useState<Lookups["customers"]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState(true);
  const [company, setCompany] = useState<Record<string, string>>({});
  const [buyer, setBuyer] = useState<Customer | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const decided = useRef(false);

  const load = useCallback(async () => {
    if (Number.isNaN(id)) return;
    setMsg(null);
    try {
      const [detail, lookups] = await Promise.all([
        apiJson<Detail>(`/api/invoices/${id}`),
        apiJson<Lookups>("/api/lookups"),
      ]);
      setData(detail);
      setCustomers(lookups.customers);
      if (!decided.current) {
        decided.current = true;
        const view = new URLSearchParams(window.location.search).get("view") === "1";
        setEditing(!(view || isFinishedDocument("invoice", detail.status)));
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!data || editing) return;
    let cancel = false;
    void Promise.all([
      apiJson<{ key: string; value: string }[]>("/api/settings"),
      apiJson<Customer[]>("/api/customers"),
      apiJson<{ quotes: { label: string }[]; orders: { label: string }[] }>(
        `/api/document-links?kind=invoice&id=${data.id}`
      ),
    ])
      .then(([settings, customersAll, links]) => {
        if (cancel) return;
        const map: Record<string, string> = {};
        for (const row of settings) map[row.key] = row.value;
        setCompany(map);
        setBuyer(customersAll.find((row) => row.id === data.customerId) ?? null);
        const next = [
          ...links.quotes.map((row) => czechDocumentLabel(row.label)),
          ...links.orders.map((row) => czechDocumentLabel(row.label)),
          documentHeading("invoice", data.number),
        ];
        if (data.status === "Paid") next.push("Platba přijata");
        setSteps(next);
      })
      .catch(() => {
        if (!cancel) setSteps([documentHeading("invoice", data.number)]);
      });
    return () => {
      cancel = true;
    };
  }, [data, editing]);

  async function markPaid() {
    if (!data) return;
    setMsg(null);
    try {
      await apiVoid(`/api/invoices/${id}/mark-paid`, {
        method: "PATCH",
        body: JSON.stringify({ paidAmount: data.totalAmount }),
      });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function save() {
    if (!data) return;
    try {
      await apiVoid(`/api/invoices/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          customerId: data.customerId,
          status: data.status,
          paymentMethod: data.paymentMethod,
          notes: data.notes,
          issueDate: data.issueDate,
          dueDate: data.dueDate,
          paidAmount: data.paidAmount,
          lines: data.lines.map((l) => ({
            sourceCalculationId: l.sourceCalculationId,
            sourceOrderId: l.sourceOrderId,
            sourceOrderLineId: l.sourceOrderLineId,
            description: l.description,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            taxRatePercent: l.taxRatePercent,
          })),
        }),
      });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  function addLine() {
    if (!data) return;
    setData({
      ...data,
      lines: [
        ...data.lines,
        {
          id: -Date.now(),
          description: "Položka",
          quantity: 1,
          unitPrice: 0,
          taxRatePercent: 21,
          lineTotal: 0,
          sourceCalculationId: null,
          sourceOrderId: null,
          sourceOrderLineId: null,
        },
      ],
    });
  }

  function updateLine(i: number, patch: Partial<Line>) {
    if (!data) return;
    const lines = [...data.lines];
    lines[i] = { ...lines[i], ...patch };
    const l = lines[i];
    l.lineTotal = Math.round(l.quantity * l.unitPrice);
    setData({ ...data, lines });
  }

  function removeLine(i: number) {
    if (!data) return;
    setData({ ...data, lines: data.lines.filter((_, j) => j !== i) });
  }

  if (!data) return <p className="text-muted">{msg ?? "Načítám…"}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/invoices" className="text-sm text-accent hover:underline">
            ← Seznam
          </Link>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight text-ink">{documentHeading("invoice", data.number)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={apiUrl(`/api/invoices/${id}/pdf`)} target="_blank" rel="noreferrer" className={btnSecondary}>
            Stáhnout PDF
          </a>
          {data.status !== "Paid" && data.status !== "Cancelled" && (
            <button type="button" onClick={() => void markPaid()} className={btnSecondary}>
              Označit jako zaplaceno
            </button>
          )}
          {editing ? (
            <>
              <button type="button" onClick={() => setEditing(false)} className={btnSecondary}>
                Prohlédnout
              </button>
              <button type="button" onClick={() => void save()} className={btnPrimary}>
                Uložit
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setEditing(true)} className={btnPrimary}>
              Upravit
            </button>
          )}
        </div>
      </div>
      <DocumentChain kind="invoice" id={data.id} />
      {msg && (
        <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          {msg}
        </div>
      )}
      {editing ? (
      <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Odběratel
          <div className="mt-1">
            <CustomerSelect
              customers={customers}
              value={data.customerId}
              onChange={(v) =>
                setData({
                  ...data,
                  customerId: v === "" ? data.customerId : v,
                })
              }
            />
          </div>
        </label>
        <label className={labelClass}>
          Stav
          <select
            className={inputClass}
            value={data.status}
            onChange={(e) => setData({ ...data, status: e.target.value })}
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                {INVOICE_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Uhrazeno (Kč)
          <input
            type="number"
            className={inputClass}
            value={data.paidAmount}
            onChange={(e) =>
              setData({
                ...data,
                paidAmount: parseFloat(e.target.value) || 0,
              })
            }
          />
        </label>
        <label className={labelClass}>
          Platba
          <input
            className={inputClass}
            value={data.paymentMethod ?? ""}
            onChange={(e) =>
              setData({ ...data, paymentMethod: e.target.value || null })
            }
          />
        </label>
      </div>
      <label className={labelClass}>
        Poznámka
        <textarea
          className={inputClass}
          rows={2}
          value={data.notes ?? ""}
          onChange={(e) => setData({ ...data, notes: e.target.value || null })}
        />
      </label>
      <LineTable lines={data.lines} onChange={updateLine} onRemove={removeLine} onAdd={addLine} showTax />
      </>
      ) : (
        <InvoicePaper data={data} company={company} buyer={buyer} steps={steps} />
      )}
    </div>
  );
}

function InvoicePaper({
  data,
  company,
  buyer,
  steps,
}: {
  data: Detail;
  company: Record<string, string>;
  buyer: Customer | null;
  steps: string[];
}) {
  const base = data.lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const vat = data.lines.reduce((sum, line) => sum + (line.lineTotal * line.taxRatePercent) / 100, 0);
  const rates = data.lines.map((line) => line.taxRatePercent).filter((rate, index, all) => all.indexOf(rate) === index);
  const symbol = data.number.replace(/\D/g, "");
  const account = company["Company.BankAccount"] || company["Company.Iban"] || "—";
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <article className={`${cardClass} p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted">Dodavatel</p>
            <p className="font-display mt-1 text-lg font-semibold">{company["Company.Name"] || "—"}</p>
            <p className="text-sm text-muted">{company["Company.Address"]}</p>
            <p className="text-sm text-muted">
              IČO {company["Company.Ico"] || "—"} · DIČ {company["Company.Dic"] || "—"}
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-lg font-semibold">Faktura</p>
            <p className="text-sm text-muted">č. {data.number.replace(/^(INV)-/i, "")}</p>
            <p className="text-sm text-muted">VS {symbol || "—"}</p>
          </div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted">Odběratel</p>
            <p className="mt-1 font-medium">{buyer?.name || data.customerName}</p>
            <p className="text-sm text-muted">{[buyer?.street, [buyer?.zip, buyer?.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</p>
            <p className="text-sm text-muted">
              IČO {buyer?.companyId || "—"} · DIČ {buyer?.vatId || "—"}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-muted">Termíny</p>
            <p className="mt-1 text-sm">Vystaveno: {formatDate(data.issueDate)}</p>
            <p className="text-sm">Splatnost: {formatDate(data.dueDate)}</p>
            <p className="text-sm">Úhrada: {data.paymentMethod || company["Company.PaymentMethod"] || "—"}</p>
          </div>
        </div>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 font-medium">Položka</th>
                <th className="py-2 font-medium">Množství</th>
                <th className="py-2 text-right font-medium">Cena/ks</th>
                <th className="py-2 text-right font-medium">Celkem</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line) => (
                <tr key={line.id} className="border-b border-line">
                  <td className="py-2">{line.description}</td>
                  <td className="py-2">{line.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{kc(line.unitPrice)}</td>
                  <td className="py-2 text-right tabular-nums">{kc(line.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 space-y-1 text-right text-sm">
          <p>Základ daně {kc(base)}</p>
          <p>DPH {rates.length === 1 ? `${rates[0]} %` : ""} {kc(vat)}</p>
          <p className="font-display text-xl font-semibold">K úhradě {kc(base + vat)}</p>
          <p className="text-muted">Účet: {account}</p>
          {data.paidAmount > 0 && <p className="text-muted">Uhrazeno {kc(data.paidAmount)}</p>}
        </div>
        {data.notes && <p className="mt-4 text-sm text-muted">{data.notes}</p>}
      </article>
      <aside className={`${cardClass} p-4`}>
        <h2 className="font-display text-base font-semibold">Průběh</h2>
        <ol className="mt-3 space-y-3 text-sm">
          {steps.map((step, index) => (
            <li key={`${step}-${index}`} className="flex gap-2">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
