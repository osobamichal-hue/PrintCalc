"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { DocumentChain } from "@/components/DocumentChain";
import { DocumentSheet, kc } from "@/components/DocumentSheet";
import { LineTable } from "@/components/LineTable";
import { apiJson, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { ORDER_STATUS, isFinishedDocument } from "@/lib/status";
import { btnPrimary, btnSecondary, inputClass, labelClass } from "@/lib/ui";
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
  const [editing, setEditing] = useState(true);
  const decided = useRef(false);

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
      if (!decided.current) {
        decided.current = true;
        const view = new URLSearchParams(window.location.search).get("view") === "1";
        setEditing(!(view || isFinishedDocument("order", detail.status)));
      }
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
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/orders" className="text-sm text-accent hover:underline">
            ← Seznam
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{documentHeading("order", data.number)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void createInvoice()} className={btnSecondary}>
            Vytvořit fakturu
          </button>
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
      <DocumentChain kind="order" id={data.id} />
      {msg && (
        <div className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          {msg}
        </div>
      )}
      {editing ? (
      <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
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
        <label className={labelClass}>
          Název
          <input
            className={inputClass}
            value={data.title}
            onChange={(e) => setData({ ...data, title: e.target.value })}
          />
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
                {ORDER_STATUS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <LineTable lines={data.lines} onChange={updateLine} onRemove={removeLine} onAdd={addLine} />
      </>
      ) : (
        <DocumentSheet
          title={data.title}
          status={data.status}
          statusLabel={ORDER_STATUS[data.status] ?? data.status}
          facts={[{ label: "Zákazník", value: data.customerName }]}
          lines={data.lines}
          total={kc(data.lines.reduce((sum, line) => sum + line.lineTotal, 0))}
        />
      )}
    </div>
  );
}
