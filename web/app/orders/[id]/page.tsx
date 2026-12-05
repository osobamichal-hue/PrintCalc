"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { DocumentChain } from "@/components/DocumentChain";
import { apiJson, apiVoid } from "@/lib/api";
import { ORDER_STATUS } from "@/lib/status";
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
  lines: Line[];
};

const statuses = [
  "Draft",
  "Confirmed",
  "InProduction",
  "Completed",
  "Cancelled",
] as const;

export default function OrderDetailPage() {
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
        apiJson<Detail>(`/api/orders/${id}`),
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
    try {
      await apiVoid(`/api/orders/${id}`, {
        method: "PUT",
        body: JSON.stringify({
          customerId: data.customerId,
          title: data.title,
          status: data.status,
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

  async function createInvoice() {
    setMsg(null);
    try {
      const res = await apiJson<{ id: number }>("/api/invoices/from-orders", {
        method: "POST",
        body: JSON.stringify({
          orderIds: [id],
          detailed: true,
          dueDays: 14,
          paymentMethod: "Převodem",
          invoiceNumberPrefix: null,
        }),
      });
      router.push(`/invoices/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  if (!data) return <p className="text-zinc-500">{msg ?? "Načítám…"}</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Zakázka {data.number}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void createInvoice()} className={btnSecondary}>
            Vytvořit fakturu
          </button>
          <Link href="/orders" className={linkAction}>
            ← Seznam
          </Link>
        </div>
      </div>
      <DocumentChain kind="order" id={data.id} />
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
                {ORDER_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted">Zákazník: {data.customerName}</p>
      <div className="space-y-2">
        <div className="flex justify-between">
          <h2 className="text-sm font-medium text-muted">Řádky</h2>
          <button type="button" onClick={addLine} className={linkAction}>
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
              {l.lineTotal}
            </span>
            <button
              type="button"
              className="text-xs text-red-400"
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
