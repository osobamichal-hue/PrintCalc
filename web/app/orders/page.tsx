"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { SourcePickDialog } from "@/components/SourcePickDialog";
import { SplitButton } from "@/components/SplitButton";
import { StatusChip } from "@/components/StatusChip";
import { DocumentBoard, formatMaterial } from "@/components/DocumentBoard";
import { FilterChips, ViewSwitch } from "@/components/ui/FilterBar";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { ORDER_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, cardClass, labelClass, linkAction, linkDanger, linkMuted, tableBody, tableHead, tableWrap } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

type OrderRow = {
  id: number;
  number: string;
  title: string;
  customerId: number;
  customerName: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  dueDate: string | null;
  printerId: number | null;
  scheduledStart: string | null;
  printerName?: string | null;
  materialLabel?: string | null;
  materialGrams?: number | null;
  progressPercent?: number | null;
};

type QuotePick = { id: number; number: string; title: string; customerId: number; totalAmount: number };
type ScheduleJob = {
  orderId: number;
  number: string;
  title: string;
  customerName: string;
  printerName: string | null;
  start: string;
  hours: number;
};

export default function OrdersPage() {
  const router = useRouter();
  const [items, setItems] = useState<OrderRow[]>([]);
  const [quotes, setQuotes] = useState<QuotePick[]>([]);
  const [customers, setCustomers] = useState<Lookups["customers"]>([]);
  const [blankOpen, setBlankOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [blankCustomer, setBlankCustomer] = useState<number | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list" | "calendar">("board");
  const [filter, setFilter] = useState("all");
  const [jobs, setJobs] = useState<ScheduleJob[]>([]);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [orders, quoteRows, lookups, schedule] = await Promise.all([
        apiJson<OrderRow[]>("/api/orders"),
        apiJson<QuotePick[]>("/api/quotes"),
        apiJson<Lookups>("/api/lookups"),
        apiJson<ScheduleJob[]>("/api/print-schedule?days=4"),
      ]);
      setItems(orders);
      setQuotes(quoteRows);
      setCustomers(lookups.customers);
      setJobs(schedule);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createBlank() {
    setMsg(null);
    if (blankCustomer === "") {
      setMsg("Vyberte zákazníka.");
      return;
    }
    try {
      const res = await apiJson<{ id: number }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({ customerId: blankCustomer, title: null, lines: null }),
      });
      router.push(`/orders/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function createFromQuotes(ids: number[], detailed: boolean) {
    setMsg(null);
    if (ids.length === 0) {
      setMsg("Vyberte nabídky.");
      return;
    }
    try {
      const res = await apiJson<{ id: number }>("/api/orders/from-quotes", {
        method: "POST",
        body: JSON.stringify({ quoteIds: ids, detailed }),
      });
      router.push(`/orders/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function del(id: number) {
    if (!confirm("Smazat zakázku?")) return;
    try {
      await apiVoid(`/api/orders/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Zakázky"
        description={`${items.filter((row) => row.status !== "Completed" && row.status !== "Cancelled").length} aktivních`}
      >
        <ViewSwitch
          value={view}
          onChange={setView}
          options={[
            { id: "board", label: "Nástěnka" },
            { id: "list", label: "Seznam" },
            { id: "calendar", label: "Kalendář" },
          ]}
        />
        <SplitButton
          label="Nová zakázka"
          onClick={() => {
            setBlankCustomer("");
            setMsg(null);
            setBlankOpen(true);
          }}
          items={[
            {
              label: "Z nabídek",
              onClick: () => {
                setMsg(null);
                setPickOpen(true);
              },
            },
          ]}
        />
      </PageHeader>

      {msg && !blankOpen && !pickOpen && <StatusBanner message={msg} />}

      <FilterChips
        value={filter}
        onChange={setFilter}
        options={[
          { id: "all", label: "Všechny" },
          { id: "week", label: "Tento týden" },
          { id: "overdue", label: "Po termínu" },
        ]}
      />

      {view === "calendar" ? (
        <PrintCalendar jobs={jobs} />
      ) : view === "board" ? (
        <>
          <DocumentBoard
            columns={[
              { key: "Draft", label: ORDER_STATUS.Draft },
              { key: "Confirmed", label: ORDER_STATUS.Confirmed },
              { key: "InProduction", label: ORDER_STATUS.InProduction },
              { key: "Completed", label: ORDER_STATUS.Completed },
            ]}
            items={visibleOrders(items, filter)}
            status={(order) => order.status}
            renderCard={(order) => <OrderCard order={order} />}
          />
          {items.some((order) => order.status === "Cancelled") && (
            <p className="text-xs text-muted">Zrušené zakázky jsou v seznamu.</p>
          )}
        </>
      ) : (
      <div className={tableWrap}>
        <table className="w-full text-left text-sm">
          <thead className={tableHead}>
            <tr>
              <th className="px-3 py-2">Číslo</th>
              <th className="px-3 py-2">Název</th>
              <th className="px-3 py-2">Zákazník</th>
              <th className="px-3 py-2">Stav</th>
              <th className="px-3 py-2">Částka</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className={tableBody}>
            {visibleOrders(items, filter).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted">
                  Žádné zakázky.
                </td>
              </tr>
            ) : (
              visibleOrders(items, filter).map((order) => (
                <tr key={order.id} className="hover:bg-[var(--row-hover)]">
                  <td className="px-3 py-2 font-mono text-muted">{documentHeading("order", order.number)}</td>
                  <td className="px-3 py-2 text-ink">{order.title}</td>
                  <td className="px-3 py-2 text-muted">{order.customerName}</td>
                  <td className="px-3 py-2">
                    <StatusChip status={order.status} label={ORDER_STATUS[order.status] ?? order.status} />
                  </td>
                  <td className="px-3 py-2">{order.totalAmount} Kč</td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-2">
                    <Link href={`/orders/${order.id}?view=1`} className={linkAction}>
                      Prohlédnout
                    </Link>
                    <Link href={`/orders/${order.id}`} className={linkMuted}>
                      Upravit
                    </Link>
                    <button type="button" className={linkDanger} onClick={() => void del(order.id)}>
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

      {view === "board" && items.some((order) => order.status === "Cancelled") && (
        <p className="text-sm text-muted">
          Zrušené zakázky jsou v seznamu: {items.filter((order) => order.status === "Cancelled").length}.
        </p>
      )}

      <Modal
        open={blankOpen}
        onClose={() => setBlankOpen(false)}
        title="Nová zakázka"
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
        <label className={labelClass}>
          Zákazník
          <div className="mt-1">
            <CustomerSelect customers={customers} value={blankCustomer} onChange={setBlankCustomer} />
          </div>
        </label>
      </Modal>

      <SourcePickDialog
        open={pickOpen}
        title="Převzít z nabídek"
        error={msg && pickOpen ? msg : null}
        items={quotes.map((quote) => ({
          id: quote.id,
          primary: documentHeading("quote", quote.number),
          secondary: quote.title,
          amount: `${quote.totalAmount} Kč`,
        }))}
        onClose={() => setPickOpen(false)}
        onConfirm={(ids, detailed) => void createFromQuotes(ids, detailed)}
      />
    </div>
  );
}

function visibleOrders(items: OrderRow[], filter: string) {
  const now = new Date();
  return items.filter((order) => {
    if (filter === "all") return true;
    if (!order.dueDate) return false;
    const due = new Date(order.dueDate);
    if (filter === "overdue") return due < now && order.status !== "Completed" && order.status !== "Cancelled";
    const start = new Date(now);
    const day = (start.getDay() + 6) % 7;
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - day);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return due >= start && due < end;
  });
}

function OrderCard({ order }: { order: OrderRow }) {
  const late = order.dueDate != null && new Date(order.dueDate) < new Date() && order.status !== "Completed" && order.status !== "Cancelled";
  const material = formatMaterial(order.materialGrams);
  return (
    <Link href={`/orders/${order.id}`} className={`${cardClass} block p-3 transition-colors duration-150 hover:border-accent`}>
      <div className="flex items-start justify-between gap-2">
        <div className="font-display text-sm font-semibold text-ink">{documentHeading("order", order.number)}</div>
        {late && <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-accent-text">Po termínu</span>}
      </div>
      <div className="mt-1 text-sm text-ink">{order.title}</div>
      <div className="mt-1 truncate text-xs text-muted">{order.customerName}</div>
      {(order.materialLabel || material) && (
        <div className="mt-2 text-xs text-muted">
          {order.materialLabel}
          {order.materialLabel && material ? " · " : ""}
          {material}
        </div>
      )}
      {order.printerName && <div className="mt-1 text-xs text-muted">{order.printerName}</div>}
      {order.dueDate && !late && (
        <div className="mt-1 text-xs text-muted">do {new Date(order.dueDate).toLocaleDateString("cs-CZ")}</div>
      )}
      {order.progressPercent != null && (
        <div className="mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent" style={{ width: `${order.progressPercent}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-muted">{order.progressPercent} %</div>
        </div>
      )}
      <div className="mt-2 text-right font-display text-sm tabular-nums text-ink">{order.totalAmount} Kč</div>
    </Link>
  );
}

function PrintCalendar({ jobs }: { jobs: ScheduleJob[] }) {
  const days = Array.from({ length: 4 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + index);
    return day;
  });
  return (
    <div className="grid gap-3 md:grid-cols-4">
      {days.map((day) => {
        const next = new Date(day);
        next.setDate(day.getDate() + 1);
        const rows = jobs.filter((job) => {
          const start = new Date(job.start);
          const end = new Date(start.getTime() + job.hours * 3600_000);
          return start < next && end > day;
        });
        return (
          <section key={day.toISOString()}>
            <h2 className="mb-2 text-sm font-medium text-ink">
              {day.toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" })}
            </h2>
            <div className="space-y-2">
              {rows.length === 0 && <p className="text-xs text-muted">Volno</p>}
              {rows.map((job) => (
                <Link key={`${day.toISOString()}-${job.orderId}`} href={`/orders/${job.orderId}`} className={`${cardClass} block p-3`}>
                  <div className="text-sm font-medium text-ink">{documentHeading("order", job.number)}</div>
                  <div className="text-xs text-muted">{job.title}</div>
                  <div className="mt-1 text-xs text-muted">{job.printerName ?? "Bez tiskárny"}</div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
