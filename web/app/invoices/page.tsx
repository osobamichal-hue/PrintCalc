"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CustomerSelect } from "@/components/CustomerSelect";
import { SourcePickDialog } from "@/components/SourcePickDialog";
import { SplitButton } from "@/components/SplitButton";
import { StatusChip } from "@/components/StatusChip";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiUrl, apiVoid } from "@/lib/api";
import { INVOICE_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, inputClass, labelClass, linkAction, linkDanger, linkMuted, tableBody, tableHead, tableWrap } from "@/lib/ui";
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
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [invoiceRows, orderRows, quoteRows, calcRows, lookups] = await Promise.all([
        apiJson<InvRow[]>("/api/invoices"),
        apiJson<{ id: number; number: string; title: string; totalAmount: number }[]>("/api/orders"),
        apiJson<{ id: number; number: string; title: string; totalAmount: number }[]>("/api/quotes"),
        apiJson<{ id: number; title: string; customerId: number | null; totalWithMargin: number }[]>("/api/calculations"),
        apiJson<Lookups>("/api/lookups"),
      ]);
      setItems(invoiceRows);
      setOrders(orderRows);
      setQuotes(quoteRows);
      setCalcs(calcRows);
      setCustomers(lookups.customers);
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
          invoiceNumberPrefix: null,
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
          invoiceNumberPrefix: null,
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
      ? orders.map((row) => ({ id: row.id, primary: row.number, secondary: row.title, amount: `${row.totalAmount} Kč` }))
      : source === "quotes"
        ? quotes.map((row) => ({ id: row.id, primary: row.number, secondary: row.title, amount: `${row.totalAmount} Kč` }))
        : calcs.map((row) => ({ id: row.id, primary: `#${row.id}`, secondary: row.title, amount: `${row.totalWithMargin} Kč` }));

  const sourceTitle =
    source === "orders" ? "Převzít ze zakázek" : source === "quotes" ? "Převzít z nabídek" : "Převzít z kalkulací";

  return (
    <div className="space-y-4">
      <PageHeader title="Faktury" description="Fakturu lze vystavit přímo. Zakázka, nabídka ani kalkulace nejsou povinné.">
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
                <td colSpan={5} className="px-3 py-8 text-center text-zinc-500">
                  Žádné faktury.
                </td>
              </tr>
            ) : (
              items.map((invoice) => (
                <tr key={invoice.id} className="hover:bg-[var(--row-hover)]">
                  <td className="px-3 py-2 font-mono text-zinc-500">{invoice.number}</td>
                  <td className="px-3 py-2 text-zinc-800 dark:text-zinc-200">{invoice.customerName}</td>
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
                    <Link href={`/invoices/${invoice.id}`} className={linkAction}>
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
