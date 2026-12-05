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
import { apiJson, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { ORDER_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, labelClass, linkAction, linkDanger, linkMuted, tableBody, tableHead, tableWrap } from "@/lib/ui";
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
};

type QuotePick = { id: number; number: string; title: string; customerId: number; totalAmount: number };

export default function OrdersPage() {
  const router = useRouter();
  const [items, setItems] = useState<OrderRow[]>([]);
  const [quotes, setQuotes] = useState<QuotePick[]>([]);
  const [customers, setCustomers] = useState<Lookups["customers"]>([]);
  const [blankOpen, setBlankOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [blankCustomer, setBlankCustomer] = useState<number | "">("");
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [orders, quoteRows, lookups] = await Promise.all([
        apiJson<OrderRow[]>("/api/orders"),
        apiJson<QuotePick[]>("/api/quotes"),
        apiJson<Lookups>("/api/lookups"),
      ]);
      setItems(orders);
      setQuotes(quoteRows);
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
      <PageHeader title="Zakázky" description="Zakázka může vzniknout sama, nebo převzetím řádků z nabídky.">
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
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-zinc-500">
                  Žádné zakázky.
                </td>
              </tr>
            ) : (
              items.map((order) => (
                <tr key={order.id} className="hover:bg-[var(--row-hover)]">
                  <td className="px-3 py-2 font-mono text-zinc-500">{documentHeading("order", order.number)}</td>
                  <td className="px-3 py-2 text-zinc-800 dark:text-zinc-200">{order.title}</td>
                  <td className="px-3 py-2 text-zinc-500">{order.customerName}</td>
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
