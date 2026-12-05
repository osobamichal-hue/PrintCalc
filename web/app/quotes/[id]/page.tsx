"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { DocumentChain } from "@/components/DocumentChain";
import { apiJson, apiVoid } from "@/lib/api";
import { QUOTE_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, fieldClass, inputClass, linkAction } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

type Line = {
  id: number;
  sourceCalculationId: number | null;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type Detail = {
  id: number;
  number: string;
  title: string;
  customerId: number;
  customerName: string;
  status: string;
  totalAmount: number;
  issueDate: string;
  notes: string | null;
  lines: Line[];
};

const statuses = ["Draft", "Sent", "Accepted", "Rejected"] as const;

export default function QuoteDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = parseInt(String(params.id), 10);
  const [data, setData] = useState<Detail | null>(null);
  const [customers, setCustomers] = useState<Lookups["customers"]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (Number.isNaN(id)) return;
    setMsg(null);
    try {
      const [detail, lookups] = await Promise.all([
        apiJson<Detail>(`/api/quotes/${id}`),
        apiJson<Lookups>("/api/lookups"),
      ]);
      setData(detail);
      setCustomers(lookups.customers);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save() {
    if (!data) return;
    setMsg(null);
    try {
      await apiVoid(`/api/quotes/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          customerId: data.customerId,
          title: data.title,
          status: data.status,
          notes: data.notes,
          lines: data.lines.map((l) => ({
            sourceCalculationId: l.sourceCalculationId,
            description: l.description,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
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
          sourceCalculationId: null,
          description: "Položka",
          quantity: 1,
          unitPrice: 0,
          lineTotal: 0,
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

  async function createOrder() {
    setMsg(null);
    try {
      const res = await apiJson<{ id: number }>("/api/orders/from-quotes", {
        method: "POST",
        body: JSON.stringify({ quoteIds: [id], detailed: true }),
      });
      router.push(`/orders/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  if (!data) return <p className="text-zinc-500">{msg ?? "Načítám…"}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Nabídka {data.number}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void createOrder()} className={btnSecondary}>
            Vytvořit zakázku
          </button>
          <Link href="/quotes" className={linkAction}>
            ← Seznam
          </Link>
        </div>
      </div>
      <DocumentChain kind="quote" id={data.id} />
      {msg && (
        <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          {msg}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-[13px] text-muted">
          Zákazník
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
        <label className="text-[13px] text-muted">
          Název
          <input
            className={inputClass}
            value={data.title}
            onChange={(e) => setData({ ...data, title: e.target.value })}
          />
        </label>
        <label className="text-[13px] text-muted">
          Stav
          <select
            className={inputClass}
            value={data.status}
            onChange={(e) => setData({ ...data, status: e.target.value })}
          >
            {statuses.map((s) => (
              <option key={s} value={s}>
                {QUOTE_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="text-[13px] text-muted">
        Poznámka
        <textarea
          className={inputClass}
          rows={2}
          value={data.notes ?? ""}
          onChange={(e) => setData({ ...data, notes: e.target.value || null })}
        />
      </label>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted">Řádky</h2>
          <button
            type="button"
            onClick={addLine}
            className={linkAction}
          >
            + řádek
          </button>
        </div>
        {data.lines.map((l, i) => (
          <div
            key={l.id}
            className="grid gap-2 rounded-lg border border-line bg-wash p-2 sm:grid-cols-12"
          >
            <input
              className={`sm:col-span-5 ${fieldClass}`}
              value={l.description}
              onChange={(e) => updateLine(i, { description: e.target.value })}
            />
            <input
              type="number"
              className={`sm:col-span-2 ${fieldClass}`}
              value={l.quantity}
              onChange={(e) =>
                updateLine(i, { quantity: parseFloat(e.target.value) || 0 })
              }
            />
            <input
              type="number"
              className={`sm:col-span-2 ${fieldClass}`}
              value={l.unitPrice}
              onChange={(e) =>
                updateLine(i, { unitPrice: parseFloat(e.target.value) || 0 })
              }
            />
            <span className="sm:col-span-2 self-center text-sm text-muted">
              {l.lineTotal} Kč
            </span>
            <button
              type="button"
              className="sm:col-span-1 text-xs text-red-400"
              onClick={() => removeLine(i)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => void save()}
        className={btnPrimary}
      >
        Uložit
      </button>
    </div>
  );
}
