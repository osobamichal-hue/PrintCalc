"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid } from "@/lib/api";
import { btnPrimary, btnSecondary, linkAction, linkDanger, tableBody, tableHead, tableWrap } from "@/lib/ui";

const STATUS: Record<string, string> = {
  Draft: "Koncept",
  ReadyToMatch: "K párování",
  Matched: "Spárováno",
  Posted: "Na skladě",
  Cancelled: "Zrušeno",
};

const SOURCE: Record<string, string> = {
  Manual: "Ručně",
  Isdoc: "ISDOC",
  Xml: "XML",
  Csv: "CSV",
  Excel: "Excel",
  Pdf: "PDF",
};

type Row = {
  id: number;
  number: string;
  supplierName: string;
  issueDate: string;
  status: string;
  importSource: string;
  totalAmount: number;
  lineCount: number;
  matchedLineCount: number;
};

export function PurchaseInvoiceList() {
  const [items, setItems] = useState<Row[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      setItems(await apiJson<Row[]>("/api/purchase-invoices"));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function remove(id: number) {
    if (!confirm("Smazat přijatou fakturu?")) return;
    setMsg(null);
    try {
      await apiVoid(`/api/purchase-invoices/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Link href="/purchase-invoices/import" className={btnSecondary}>
          Import souboru
        </Link>
        <Link href="/purchase-invoices/new" className={btnPrimary}>
          Nová přijatá FA
        </Link>
      </div>
      {msg && <StatusBanner message={msg} />}
      <div className={tableWrap}>
        <table className="w-full text-left text-sm">
          <thead className={tableHead}>
            <tr>
              <th className="px-3 py-2">Číslo</th>
              <th className="px-3 py-2">Dodavatel</th>
              <th className="px-3 py-2">Datum</th>
              <th className="px-3 py-2">Stav</th>
              <th className="px-3 py-2">Zdroj</th>
              <th className="px-3 py-2 text-right">Celkem</th>
              <th className="px-3 py-2">Párování</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody className={tableBody}>
            {items.map((row) => (
              <tr key={row.id} className="hover:bg-[var(--row-hover)]">
                <td className="px-3 py-2 font-medium">{row.number}</td>
                <td className="px-3 py-2">{row.supplierName}</td>
                <td className="px-3 py-2">{new Date(row.issueDate).toLocaleDateString("cs-CZ")}</td>
                <td className="px-3 py-2">{STATUS[row.status] ?? row.status}</td>
                <td className="px-3 py-2">{SOURCE[row.importSource] ?? row.importSource}</td>
                <td className="px-3 py-2 text-right">{row.totalAmount.toLocaleString("cs-CZ")} Kč</td>
                <td className="px-3 py-2">
                  {row.lineCount > 0
                    ? `${Math.round((100 * row.matchedLineCount) / row.lineCount)} % (${row.matchedLineCount}/${row.lineCount})`
                    : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <Link href={`/purchase-invoices/${row.id}`} className={linkAction}>
                    Detail
                  </Link>
                  {row.status !== "Posted" && (
                    <>
                      {" · "}
                      <button type="button" className={linkDanger} onClick={() => void remove(row.id)}>
                        Smazat
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-8 text-center text-zinc-500">
                  Zatím žádné přijaté faktury.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
