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
import { QUOTE_STATUS } from "@/lib/status";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass, linkAction, linkDanger, linkMuted, tableBody, tableHead, tableWrap } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

type QuoteRow = {
  id: number;
  number: string;
  title: string;
  customerId: number;
  customerName: string;
  status: string;
  totalAmount: number;
  issueDate: string;
};

export default function QuotesPage() {
  const router = useRouter();
  const [items, setItems] = useState<QuoteRow[]>([]);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [calcs, setCalcs] = useState<{ id: number; title: string; customerId: number | null; totalWithMargin?: number }[]>([]);
  const [blankOpen, setBlankOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [blankCustomer, setBlankCustomer] = useState<number | "">("");
  const [filterCustomer, setFilterCustomer] = useState<number | "">("");
  const [msg, setMsg] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [q, l, c] = await Promise.all([
        apiJson<QuoteRow[]>("/api/quotes"),
        apiJson<Lookups>("/api/lookups"),
        apiJson<{ id: number; title: string; customerId: number | null; totalWithMargin?: number }[]>("/api/calculations"),
      ]);
      setItems(q);
      setLookups(l);
      setCalcs(c);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredCalcs = calcs.filter((calc) => !filterCustomer || calc.customerId === filterCustomer);

  async function createBlank() {
    setMsg(null);
    if (blankCustomer === "") {
      setMsg("Vyberte zákazníka.");
      return;
    }
    try {
      const res = await apiJson<{ id: number }>("/api/quotes", {
        method: "POST",
        body: JSON.stringify({ customerId: blankCustomer, title: null, lines: null }),
      });
      router.push(`/quotes/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function createFromCalcs(ids: number[], detailed: boolean) {
    setMsg(null);
    if (ids.length === 0) {
      setMsg("Vyberte kalkulace.");
      return;
    }
    try {
      const res = await apiJson<{ id: number }>("/api/quotes/from-calculations", {
        method: "POST",
        body: JSON.stringify({
          calculationIds: ids,
          detailed,
          customerId: filterCustomer === "" ? null : filterCustomer,
        }),
      });
      router.push(`/quotes/${res.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function del(id: number) {
    if (!confirm("Smazat nabídku?")) return;
    try {
      await apiVoid(`/api/quotes/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  if (!lookups) return <p className="text-muted">Načítám…</p>;

  return (
    <div className="space-y-4">
      <PageHeader title="Nabídky" description={`${items.filter((row) => row.status === "Draft" || row.status === "Sent").length} otevřených`}>
        <ViewSwitch
          value={view}
          onChange={setView}
          options={[
            { id: "board", label: "Nástěnka" },
            { id: "list", label: "Seznam" },
          ]}
        />
        <SplitButton
          label="Nová nabídka"
          onClick={() => {
            setBlankCustomer("");
            setMsg(null);
            setBlankOpen(true);
          }}
          items={[
            {
              label: "Z kalkulací",
              onClick: () => {
                setMsg(null);
                setPickOpen(true);
              },
            },
          ]}
        />
      </PageHeader>

      {msg && !blankOpen && !pickOpen && <StatusBanner message={msg} />}

      {view === "board" ? (
        <DocumentBoard
          columns={[
            { key: "Draft", label: QUOTE_STATUS.Draft },
            { key: "Sent", label: QUOTE_STATUS.Sent },
            { key: "Accepted", label: QUOTE_STATUS.Accepted },
            { key: "Rejected", label: QUOTE_STATUS.Rejected },
          ]}
          items={items}
          status={(quote) => quote.status}
          renderCard={(quote) => (
            <Link href={`/quotes/${quote.id}?view=1`} className={`${cardClass} block p-3 transition-colors duration-150 hover:border-accent`}>
              <div className="font-display text-sm font-semibold text-ink">{documentHeading("quote", quote.number)}</div>
              <div className="mt-1 text-sm text-ink">{quote.title}</div>
              <div className="mt-1 truncate text-xs text-muted">{quote.customerName}</div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <StatusChip status={quote.status} label={QUOTE_STATUS[quote.status] ?? quote.status} />
                <span className="font-display text-sm tabular-nums text-ink">{quote.totalAmount} Kč</span>
              </div>
            </Link>
          )}
        />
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
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-muted">
                  Žádné nabídky.
                </td>
              </tr>
            ) : (
              items.map((quote) => (
                <tr key={quote.id} className="hover:bg-[var(--row-hover)]">
                  <td className="px-3 py-2 font-mono text-muted">{documentHeading("quote", quote.number)}</td>
                  <td className="px-3 py-2 text-ink">{quote.title}</td>
                  <td className="px-3 py-2 text-muted">{quote.customerName}</td>
                  <td className="px-3 py-2">
                    <StatusChip status={quote.status} label={QUOTE_STATUS[quote.status] ?? quote.status} />
                  </td>
                  <td className="px-3 py-2">{quote.totalAmount} Kč</td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-2">
                    <Link href={`/quotes/${quote.id}?view=1`} className={linkAction}>
                      Prohlédnout
                    </Link>
                    <Link href={`/quotes/${quote.id}`} className={linkMuted}>
                      Upravit
                    </Link>
                    <a href={apiUrl(`/api/quotes/${quote.id}/pdf`)} target="_blank" rel="noreferrer" className={linkMuted}>
                      PDF
                    </a>
                    <button type="button" className={linkDanger} onClick={() => void del(quote.id)}>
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
        title="Nová nabídka"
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
            <CustomerSelect customers={lookups.customers} value={blankCustomer} onChange={setBlankCustomer} />
          </div>
        </label>
      </Modal>

      <SourcePickDialog
        open={pickOpen}
        title="Převzít z kalkulací"
        error={msg && pickOpen ? msg : null}
        items={filteredCalcs.map((calc) => ({
          id: calc.id,
          primary: `#${calc.id}`,
          secondary: calc.title,
          amount: calc.totalWithMargin != null ? `${calc.totalWithMargin} Kč` : undefined,
        }))}
        extra={
          <label className={labelClass}>
            Zákazník
            <select
              className={inputClass}
              value={filterCustomer}
              onChange={(e) => setFilterCustomer(e.target.value === "" ? "" : parseInt(e.target.value, 10))}
            >
              <option value="">Všichni</option>
              {lookups.customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          </label>
        }
        onClose={() => setPickOpen(false)}
        onConfirm={(ids, detailed) => void createFromCalcs(ids, detailed)}
      />
    </div>
  );
}
