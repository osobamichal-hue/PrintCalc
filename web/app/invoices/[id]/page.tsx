"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { DocumentChain } from "@/components/DocumentChain";
import { DocumentSheet, formatDate, kc } from "@/components/DocumentSheet";
import { LineTable } from "@/components/LineTable";
import { apiJson, apiUrl, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { INVOICE_STATUS, isFinishedDocument } from "@/lib/status";
import { btnPrimary, btnSecondary, inputClass, labelClass } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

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

  if (!data) return <p className="text-zinc-500">{msg ?? "Načítám…"}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/invoices" className="text-sm text-accent hover:underline">
            ← Seznam
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{documentHeading("invoice", data.number)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={apiUrl(`/api/invoices/${id}/pdf`)} target="_blank" rel="noreferrer" className={btnSecondary}>
            PDF
          </a>
          {data.status !== "Paid" && data.status !== "Cancelled" && (
            <button type="button" onClick={() => void markPaid()} className={btnSecondary}>
              Označit jako uhrazenou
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
        <DocumentSheet
          status={data.status}
          statusLabel={INVOICE_STATUS[data.status] ?? data.status}
          facts={[
            { label: "Odběratel", value: data.customerName },
            { label: "Vystaveno", value: formatDate(data.issueDate) },
            { label: "Splatnost", value: formatDate(data.dueDate) },
            { label: "Platba", value: data.paymentMethod || "—" },
            { label: "Uhrazeno", value: kc(data.paidAmount) },
          ]}
          notes={data.notes}
          lines={data.lines}
          showTax
          total={kc(data.lines.reduce((sum, line) => sum + line.lineTotal, 0))}
        />
      )}
    </div>
  );
}
