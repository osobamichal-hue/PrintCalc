"use client";

import { useCallback, useEffect, useState } from "react";
import { PurchaseInvoiceList } from "@/components/PurchaseInvoiceList";
import { EditorFrame, FormSection } from "@/components/ui/EditorFrame";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid } from "@/lib/api";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass, linkAction, linkDanger, tableBody, tableHead, tableWrap } from "@/lib/ui";

type FilamentType = {
  id: number;
  name: string;
  manufacturer: string | null;
  diameterMm: number;
  color: string | null;
  densityGPerCm3: number;
  averagePricePerKg: number;
  minStockKg: number;
  nozzleTempMinC: number | null;
  nozzleTempMaxC: number | null;
  bedTempMinC: number | null;
  bedTempMaxC: number | null;
  notes: string | null;
};

type Stock = {
  id: number;
  filamentTypeId: number;
  filamentTypeName: string;
  remainingWeightKg: number;
  initialWeightKg: number;
  pieceCount: number;
  purchasePricePerKg: number;
  receivedAt: string;
  lotNumber: string | null;
  expirationDate: string | null;
  notes: string | null;
};

type StockAlert = {
  kind: string;
  filamentTypeName: string;
  message: string;
};

type Movement = {
  id: number;
  filamentTypeName: string;
  movementType: string;
  deltaKg: number;
  occurredAt: string;
  note: string | null;
};

type ModalKind = "type" | "editType" | "editStock" | "receive" | "issue" | null;

export default function FilamentsPage() {
  const [types, setTypes] = useState<FilamentType[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [tab, setTab] = useState<"stock" | "types" | "movements" | "purchases">("stock");
  const [msg, setMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);

  const [typeForm, setTypeForm] = useState({
    name: "PLA",
    manufacturer: "",
    diameterMm: 1.75,
    color: "",
    densityGPerCm3: 1.24,
    averagePricePerKg: 0,
    minStockKg: 0,
    nozzleTempMinC: "" as string | number,
    nozzleTempMaxC: "" as string | number,
    bedTempMinC: "" as string | number,
    bedTempMaxC: "" as string | number,
    notes: "",
  });

  const [editTypeId, setEditTypeId] = useState<number | null>(null);
  const [editStockId, setEditStockId] = useState<number | null>(null);
  const [stockForm, setStockForm] = useState({
    purchasePricePerKg: 0,
    lotNumber: "",
    expirationDate: "",
    notes: "",
    pieceCount: 1,
  });

  const [recv, setRecv] = useState({
    filamentTypeId: 0,
    weightKg: 1,
    purchasePricePerKg: 400,
    supplier: "",
    pieceCount: 1,
    lotNumber: "",
    expirationDate: "",
    notes: "",
  });

  const [issue, setIssue] = useState({
    filamentTypeId: 0,
    weightKg: 0.1,
    note: "",
  });

  const loadTypes = useCallback(async () => {
    const t = await apiJson<FilamentType[]>("/api/filament-types");
    setTypes(t);
    setRecv((r) => ({ ...r, filamentTypeId: r.filamentTypeId || t[0]?.id || 0 }));
    setIssue((i) => ({ ...i, filamentTypeId: i.filamentTypeId || t[0]?.id || 0 }));
  }, []);

  const loadStocks = useCallback(async () => {
    setStocks(await apiJson<Stock[]>("/api/filament-stocks?activeOnly=true"));
  }, []);

  const loadMovements = useCallback(async () => {
    setMovements(await apiJson<Movement[]>("/api/stock-movements"));
  }, []);

  const loadAlerts = useCallback(async () => {
    try {
      setAlerts(await apiJson<StockAlert[]>("/api/stock/alerts"));
    } catch {
      setAlerts([]);
    }
  }, []);

  const refresh = useCallback(async () => {
    setMsg(null);
    try {
      await loadTypes();
      await loadStocks();
      await loadMovements();
      await loadAlerts();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, [loadAlerts, loadMovements, loadStocks, loadTypes]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function closeModal() {
    setModal(null);
    setMsg(null);
    setEditStockId(null);
  }

  function typePayload() {
    const parseOptInt = (v: string | number) => {
      if (v === "" || v === null) return null;
      const n = typeof v === "number" ? v : parseInt(String(v), 10);
      return Number.isFinite(n) ? n : null;
    };
    return {
      name: typeForm.name,
      manufacturer: typeForm.manufacturer || null,
      diameterMm: typeForm.diameterMm,
      color: typeForm.color || null,
      densityGPerCm3: typeForm.densityGPerCm3,
      minStockKg: typeForm.minStockKg,
      averagePricePerKg: typeForm.averagePricePerKg,
      nozzleTempMinC: parseOptInt(typeForm.nozzleTempMinC),
      nozzleTempMaxC: parseOptInt(typeForm.nozzleTempMaxC),
      bedTempMinC: parseOptInt(typeForm.bedTempMinC),
      bedTempMaxC: parseOptInt(typeForm.bedTempMaxC),
      notes: typeForm.notes || null,
    };
  }

  function resetTypeForm() {
    setTypeForm({
      name: "PLA",
      manufacturer: "",
      diameterMm: 1.75,
      color: "",
      densityGPerCm3: 1.24,
      averagePricePerKg: 0,
      minStockKg: 0,
      nozzleTempMinC: "",
      nozzleTempMaxC: "",
      bedTempMinC: "",
      bedTempMaxC: "",
      notes: "",
    });
    setEditTypeId(null);
  }

  function openEditType(t: FilamentType) {
    setEditTypeId(t.id);
    setTypeForm({
      name: t.name,
      manufacturer: t.manufacturer ?? "",
      diameterMm: t.diameterMm,
      color: t.color ?? "",
      densityGPerCm3: t.densityGPerCm3,
      averagePricePerKg: t.averagePricePerKg,
      minStockKg: t.minStockKg,
      nozzleTempMinC: t.nozzleTempMinC ?? "",
      nozzleTempMaxC: t.nozzleTempMaxC ?? "",
      bedTempMinC: t.bedTempMinC ?? "",
      bedTempMaxC: t.bedTempMaxC ?? "",
      notes: t.notes ?? "",
    });
    setModal("editType");
  }

  function openEditStock(s: Stock) {
    setEditStockId(s.id);
    setStockForm({
      purchasePricePerKg: s.purchasePricePerKg,
      lotNumber: s.lotNumber ?? "",
      expirationDate: s.expirationDate ? s.expirationDate.slice(0, 10) : "",
      notes: s.notes ?? "",
      pieceCount: s.pieceCount,
    });
    setModal("editStock");
  }

  async function saveStock(e: React.FormEvent) {
    e.preventDefault();
    if (!editStockId) return;
    setMsg(null);
    try {
      await apiVoid(`/api/filament-stocks/${editStockId}`, {
        method: "PUT",
        body: JSON.stringify({
          purchasePricePerKg: stockForm.purchasePricePerKg,
          lotNumber: stockForm.lotNumber || null,
          expirationDate: stockForm.expirationDate ? new Date(stockForm.expirationDate).toISOString() : null,
          notes: stockForm.notes || null,
          pieceCount: stockForm.pieceCount,
        }),
      });
      setEditStockId(null);
      closeModal();
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function addType(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiJson("/api/filament-types", {
        method: "POST",
        body: JSON.stringify(typePayload()),
      });
      resetTypeForm();
      closeModal();
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function saveType(e: React.FormEvent) {
    e.preventDefault();
    if (!editTypeId) return;
    setMsg(null);
    try {
      await apiVoid(`/api/filament-types/${editTypeId}`, {
        method: "PUT",
        body: JSON.stringify(typePayload()),
      });
      resetTypeForm();
      closeModal();
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function delType(id: number) {
    if (!confirm("Smazat typ včetně skladových dat?")) return;
    try {
      await apiVoid(`/api/filament-types/${id}`, { method: "DELETE" });
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function receive(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiVoid("/api/stock/receive", {
        method: "POST",
        body: JSON.stringify({
          filamentTypeId: recv.filamentTypeId,
          weightKg: recv.weightKg,
          purchasePricePerKg: recv.purchasePricePerKg,
          supplier: recv.supplier || null,
          pieceCount: recv.pieceCount,
          lotNumber: recv.lotNumber || null,
          expirationDate: recv.expirationDate ? new Date(recv.expirationDate).toISOString() : null,
          notes: recv.notes || null,
        }),
      });
      setRecv((r) => ({ ...r, lotNumber: "", expirationDate: "", notes: "" }));
      closeModal();
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function issueStock(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiVoid("/api/stock/issue", {
        method: "POST",
        body: JSON.stringify({
          filamentTypeId: issue.filamentTypeId,
          weightKg: issue.weightKg,
          note: issue.note || "Výdej",
        }),
      });
      closeModal();
      await refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  const tabButtons = (
    <div className="flex flex-wrap gap-2">
      {([
        ["stock", "Šarže"],
        ["types", "Katalog"],
        ["movements", "Historie"],
        ["purchases", "Přijaté faktury"],
      ] as const).map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => setTab(k)}
          className={`h-9 rounded-full px-3 text-sm transition-colors duration-150 ${tab === k ? "bg-ink text-paper" : "border border-line bg-paper text-ink hover:bg-wash"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (modal === "type" || modal === "editType") {
    const formId = modal === "type" ? "type-form" : "edit-type-form";
    return (
      <EditorFrame
        title={modal === "type" ? "Nový typ filamentu" : "Upravit typ filamentu"}
        onBack={closeModal}
        saveLabel={modal === "type" ? "Přidat" : "Uložit"}
        onSave={() => (document.getElementById(formId) as HTMLFormElement | null)?.requestSubmit()}
      >
        {msg && <StatusBanner message={msg} />}
        <form
          id={formId}
          onSubmit={(e) => void (modal === "type" ? addType(e) : saveType(e))}
          className="max-w-3xl space-y-8"
        >
          <FormSection title="Materiál">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Název
                <input className={inputClass} value={typeForm.name} onChange={(e) => setTypeForm((f) => ({ ...f, name: e.target.value }))} required />
              </label>
              <label className={labelClass}>
                Výrobce
                <input className={inputClass} value={typeForm.manufacturer} onChange={(e) => setTypeForm((f) => ({ ...f, manufacturer: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Barva
                <input className={inputClass} value={typeForm.color} onChange={(e) => setTypeForm((f) => ({ ...f, color: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Průměr (mm)
                <input type="number" step="0.01" className={inputClass} value={typeForm.diameterMm} onChange={(e) => setTypeForm((f) => ({ ...f, diameterMm: parseFloat(e.target.value) || 1.75 }))} />
              </label>
            </div>
          </FormSection>
          <FormSection title="Cena a zásoba">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Cena (Kč/kg)
                <input type="number" step="0.01" min={0} className={inputClass} value={typeForm.averagePricePerKg} onChange={(e) => setTypeForm((f) => ({ ...f, averagePricePerKg: parseFloat(e.target.value) || 0 }))} />
              </label>
              <label className={labelClass}>
                Minimální zásoba (kg)
                <input type="number" step="0.001" min={0} className={inputClass} value={typeForm.minStockKg} onChange={(e) => setTypeForm((f) => ({ ...f, minStockKg: parseFloat(e.target.value) || 0 }))} />
              </label>
            </div>
            <p className="text-xs text-muted">Cena je vážený průměr ze skladu. Příjem nebo úprava šarže ji přepočítá.</p>
          </FormSection>
          <details className="rounded-lg border border-line px-3 py-2">
            <summary className="cursor-pointer text-sm text-ink">Tiskové parametry a poznámka</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Hustota (g/cm³)
                <input type="number" step="0.01" className={inputClass} value={typeForm.densityGPerCm3} onChange={(e) => setTypeForm((f) => ({ ...f, densityGPerCm3: parseFloat(e.target.value) || 0 }))} />
              </label>
              <label className={labelClass}>
                Tryska od (°C)
                <input type="number" className={inputClass} value={typeForm.nozzleTempMinC} onChange={(e) => setTypeForm((f) => ({ ...f, nozzleTempMinC: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Tryska do (°C)
                <input type="number" className={inputClass} value={typeForm.nozzleTempMaxC} onChange={(e) => setTypeForm((f) => ({ ...f, nozzleTempMaxC: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Podložka od (°C)
                <input type="number" className={inputClass} value={typeForm.bedTempMinC} onChange={(e) => setTypeForm((f) => ({ ...f, bedTempMinC: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Podložka do (°C)
                <input type="number" className={inputClass} value={typeForm.bedTempMaxC} onChange={(e) => setTypeForm((f) => ({ ...f, bedTempMaxC: e.target.value }))} />
              </label>
              <label className={`${labelClass} sm:col-span-2`}>
                Poznámka
                <textarea className={`${inputClass} h-20 py-2`} value={typeForm.notes} onChange={(e) => setTypeForm((f) => ({ ...f, notes: e.target.value }))} />
              </label>
            </div>
          </details>
        </form>
      </EditorFrame>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Sklad" description="Šarže na skladě. Katalog materiálu, historie pohybů a přijaté faktury jsou záložky.">
        {tab === "types" && (
          <button type="button" onClick={() => setModal("type")} className={btnPrimary}>
            + Nový typ
          </button>
        )}
        {tab === "stock" && (
          <>
            <button type="button" onClick={() => setModal("receive")} className={btnPrimary}>
              Příjem
            </button>
            <button type="button" onClick={() => setModal("issue")} className={btnSecondary}>
              Výdej
            </button>
          </>
        )}
        <button type="button" onClick={() => void refresh()} className={btnSecondary}>
          Obnovit
        </button>
      </PageHeader>

      {tabButtons}
      {alerts.length > 0 && (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-sm text-muted">
          <div className="font-medium text-accent-text">Upozornění ({alerts.length})</div>
          <ul className="mt-1 list-inside list-disc">
            {alerts.slice(0, 6).map((a, i) => (
              <li key={i}>{a.message}</li>
            ))}
          </ul>
        </div>
      )}
      {msg && !modal && <StatusBanner message={msg} />}

      {tab === "types" && (
        <div className={tableWrap}>
          <table className="w-full text-left text-sm">
            <thead className={tableHead}>
              <tr>
                <th className="px-3 py-2">Typ</th>
                <th className="px-3 py-2">Výrobce</th>
                <th className="px-3 py-2">Kč/kg</th>
                <th className="px-3 py-2">Min. kg</th>
                <th />
              </tr>
            </thead>
            <tbody className={tableBody}>
              {types.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-muted">
                    Žádné typy.{" "}
                    <button type="button" className="text-accent hover:underline" onClick={() => setModal("type")}>
                      Přidat typ
                    </button>
                  </td>
                </tr>
              ) : (
                types.map((t) => (
                  <tr key={t.id} className="hover:bg-[var(--row-hover)]">
                    <td className="px-3 py-2 font-medium text-ink">{t.name}</td>
                    <td className="px-3 py-2 text-muted">{t.manufacturer ?? "—"}</td>
                    <td className="px-3 py-2 text-muted">{t.averagePricePerKg.toFixed(2)}</td>
                    <td className="px-3 py-2 text-muted">{t.minStockKg > 0 ? t.minStockKg.toFixed(3) : "—"}</td>
                    <td className="space-x-2 px-3 py-2">
                      <button type="button" className="text-accent hover:underline" onClick={() => openEditType(t)}>Upravit</button>
                      <button type="button" className={linkDanger} onClick={() => void delType(t.id)}>Smazat</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "stock" && <StockBoard stocks={stocks} types={types} movements={movements} onEdit={openEditStock} onReceive={() => setModal("receive")} />}

      {tab === "movements" && (
        <div className={tableWrap}>
          <table className="w-full text-left text-sm">
            <thead className={tableHead}>
              <tr>
                <th className="px-3 py-2">Čas</th>
                <th className="px-3 py-2">Typ</th>
                <th className="px-3 py-2">Akce</th>
                <th className="px-3 py-2">Δ kg</th>
                <th className="px-3 py-2">Pozn.</th>
              </tr>
            </thead>
            <tbody className={tableBody}>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{new Date(m.occurredAt).toLocaleString("cs-CZ")}</td>
                  <td className="px-3 py-2">{m.filamentTypeName}</td>
                  <td className="px-3 py-2">{movementLabel(m.movementType)}</td>
                  <td className="px-3 py-2">{m.deltaKg}</td>
                  <td className="max-w-xs truncate px-3 py-2 text-muted">{m.note ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "purchases" && <PurchaseInvoiceList />}

      <Modal
        open={modal === "editStock"}
        onClose={closeModal}
        title={`Upravit skladovou kartu${editStockId ? ` #${editStockId}` : ""}`}
        footer={
          <>
            <button type="button" onClick={closeModal} className={btnSecondary}>Zrušit</button>
            <button type="submit" form="edit-stock-form" className={btnPrimary}>Uložit</button>
          </>
        }
      >
        {msg && modal === "editStock" && <StatusBanner message={msg} />}
        <form id="edit-stock-form" onSubmit={(e) => void saveStock(e)} className="space-y-3">
          <label className={labelClass}>
            Cena (Kč/kg)
            <input type="number" step="0.01" min={0} className={inputClass} value={stockForm.purchasePricePerKg} onChange={(e) => setStockForm((f) => ({ ...f, purchasePricePerKg: parseFloat(e.target.value) || 0 }))} />
          </label>
          <p className="text-xs text-muted">Po uložení se přepočítá průměrná cena typu.</p>
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClass}>
              Šarže
              <input className={inputClass} value={stockForm.lotNumber} onChange={(e) => setStockForm((f) => ({ ...f, lotNumber: e.target.value }))} />
            </label>
            <label className={labelClass}>
              Expirace
              <input type="date" className={inputClass} value={stockForm.expirationDate} onChange={(e) => setStockForm((f) => ({ ...f, expirationDate: e.target.value }))} />
            </label>
          </div>
          <label className={labelClass}>
            Počet kusů
            <input type="number" min={1} className={inputClass} value={stockForm.pieceCount} onChange={(e) => setStockForm((f) => ({ ...f, pieceCount: parseInt(e.target.value, 10) || 1 }))} />
          </label>
          <label className={labelClass}>
            Poznámka
            <textarea className={`${inputClass} h-20 py-2`} value={stockForm.notes} onChange={(e) => setStockForm((f) => ({ ...f, notes: e.target.value }))} />
          </label>
        </form>
      </Modal>

      <Modal
        open={modal === "receive"}
        onClose={closeModal}
        title="Příjem na sklad"
        footer={
          <>
            <button type="button" onClick={closeModal} className={btnSecondary}>Zrušit</button>
            <button type="submit" form="receive-form" className={btnPrimary}>Naskladnit</button>
          </>
        }
      >
        {msg && modal === "receive" && <StatusBanner message={msg} />}
        <form id="receive-form" onSubmit={(e) => void receive(e)} className="space-y-3">
          <label className={labelClass}>
            Typ
            <select className={inputClass} value={recv.filamentTypeId} onChange={(e) => setRecv((r) => ({ ...r, filamentTypeId: parseInt(e.target.value, 10) }))}>
              {types.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={labelClass}>
              Množství (kg)
              <input type="number" step="0.001" className={inputClass} value={recv.weightKg} onChange={(e) => setRecv((r) => ({ ...r, weightKg: parseFloat(e.target.value) || 0 }))} />
            </label>
            <label className={labelClass}>
              Cena (Kč/kg)
              <input type="number" step="0.01" className={inputClass} value={recv.purchasePricePerKg} onChange={(e) => setRecv((r) => ({ ...r, purchasePricePerKg: parseFloat(e.target.value) || 0 }))} />
            </label>
          </div>
          <details className="rounded-lg border border-line px-3 py-2">
            <summary className="cursor-pointer text-sm text-ink">Doplnit</summary>
            <div className="mt-3 space-y-3">
              <label className={labelClass}>
                Šarže
                <input className={inputClass} value={recv.lotNumber} onChange={(e) => setRecv((r) => ({ ...r, lotNumber: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Expirace
                <input type="date" className={inputClass} value={recv.expirationDate} onChange={(e) => setRecv((r) => ({ ...r, expirationDate: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Dodavatel
                <input className={inputClass} value={recv.supplier} onChange={(e) => setRecv((r) => ({ ...r, supplier: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Počet kusů
                <input type="number" min={1} className={inputClass} value={recv.pieceCount} onChange={(e) => setRecv((r) => ({ ...r, pieceCount: parseInt(e.target.value, 10) || 1 }))} />
              </label>
              <label className={labelClass}>
                Poznámka
                <input className={inputClass} value={recv.notes} onChange={(e) => setRecv((r) => ({ ...r, notes: e.target.value }))} />
              </label>
            </div>
          </details>
        </form>
      </Modal>

      <Modal
        open={modal === "issue"}
        onClose={closeModal}
        title="Výdej ze skladu"
        footer={
          <>
            <button type="button" onClick={closeModal} className={btnSecondary}>Zrušit</button>
            <button type="submit" form="issue-form" className={btnPrimary}>Vyskladnit</button>
          </>
        }
      >
        {msg && modal === "issue" && <StatusBanner message={msg} />}
        <form id="issue-form" onSubmit={(e) => void issueStock(e)} className="mt-3 space-y-3">
          <label className={labelClass}>
            Typ
            <select className={inputClass} value={issue.filamentTypeId} onChange={(e) => setIssue((i) => ({ ...i, filamentTypeId: parseInt(e.target.value, 10) }))}>
              {types.map((t) => (<option key={t.id} value={t.id}>{t.name}</option>))}
            </select>
          </label>
          <label className={labelClass}>
            Množství (kg)
            <input type="number" step="0.001" className={inputClass} value={issue.weightKg} onChange={(e) => setIssue((i) => ({ ...i, weightKg: parseFloat(e.target.value) || 0 }))} />
          </label>
          <label className={labelClass}>
            Poznámka
            <input className={inputClass} value={issue.note} onChange={(e) => setIssue((i) => ({ ...i, note: e.target.value }))} />
          </label>
        </form>
      </Modal>
    </div>
  );
}

function movementLabel(type: string) {
  if (type === "Receipt") return "Příjem";
  if (type === "Issue") return "Výdej";
  if (type === "InventoryAdjustment") return "Inventura";
  return type;
}

function StockBoard({
  stocks,
  types,
  movements,
  onEdit,
  onReceive,
}: {
  stocks: Stock[];
  types: FilamentType[];
  movements: Movement[];
  onEdit: (stock: Stock) => void;
  onReceive: () => void;
}) {
  const [reserved, setReserved] = useState<{ filamentTypeId: number; reservedKg: number }[]>([]);
  useEffect(() => {
    void apiJson<{ filamentTypeId: number; reservedKg: number }[]>("/api/stock/reservations")
      .then(setReserved)
      .catch(() => setReserved([]));
  }, [stocks]);
  const groups = new Map<number, { name: string; remaining: number; initial: number; value: number; pieces: number; lots: Stock[] }>();
  for (const stock of stocks) {
    const current = groups.get(stock.filamentTypeId) ?? {
      name: stock.filamentTypeName,
      remaining: 0,
      initial: 0,
      value: 0,
      pieces: 0,
      lots: [],
    };
    current.remaining += stock.remainingWeightKg;
    current.initial += stock.initialWeightKg || stock.remainingWeightKg;
    current.value += stock.remainingWeightKg * stock.purchasePricePerKg;
    current.pieces += stock.pieceCount;
    current.lots.push(stock);
    groups.set(stock.filamentTypeId, current);
  }
  const rows = Array.from(groups.entries());
  const totalKg = rows.reduce((sum, [, row]) => sum + row.remaining, 0);
  const totalValue = rows.reduce((sum, [, row]) => sum + row.value, 0);
  const reservedKg = reserved.reduce((sum, row) => sum + row.reservedKg, 0);
  const low = rows.filter(([id, row]) => {
    const min = types.find((type) => type.id === id)?.minStockKg ?? 0;
    return min > 0 && row.remaining < min;
  }).length;

  if (stocks.length === 0) {
    return (
      <p className="text-sm text-muted">
        Sklad je prázdný.{" "}
        <button type="button" className={linkAction} onClick={onReceive}>
          Naskladnit
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className={`${cardClass} px-4 py-3`}>
          <div className="text-sm text-muted">Na skladě</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{totalKg.toLocaleString("cs-CZ")} kg</div>
        </div>
        <div className={`${cardClass} px-4 py-3`}>
          <div className="text-sm text-muted">Hodnota</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{Math.round(totalValue).toLocaleString("cs-CZ")} Kč</div>
        </div>
        <div className={`${cardClass} px-4 py-3`}>
          <div className="text-sm text-muted">Rezervováno</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{reservedKg.toLocaleString("cs-CZ")} kg</div>
        </div>
        <div className={`${cardClass} px-4 py-3`}>
          <div className="text-sm text-muted">Pod minimem</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{low}</div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map(([id, row]) => {
          const min = types.find((type) => type.id === id)?.minStockKg ?? 0;
          const type = types.find((item) => item.id === id);
          const ratio = row.initial > 0 ? Math.min(1, row.remaining / row.initial) : 0;
          const hold = reserved.find((item) => item.filamentTypeId === id)?.reservedKg ?? 0;
          const short = min > 0 && row.remaining - hold < min;
          return (
            <article key={id} className={`${cardClass} p-4`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium text-ink">{row.name}</h3>
                  <p className="text-xs text-muted">{type?.manufacturer || type?.color || `${row.pieces} ks`}</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs ${short ? "bg-wash text-accent-text" : "bg-page text-muted"}`}>
                  {short ? "Dochází" : "Dostatek"}
                </span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-page">
                <div className={`h-full ${short ? "bg-accent" : "bg-ink/70"}`} style={{ width: `${Math.max(4, ratio * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm tabular-nums text-muted">
                {row.remaining.toLocaleString("cs-CZ")} kg z {row.initial.toLocaleString("cs-CZ")} kg
                {hold > 0 ? ` · rezervováno ${hold.toLocaleString("cs-CZ")} kg` : ""}
                {type && type.averagePricePerKg > 0 ? ` · ${type.averagePricePerKg} Kč/kg` : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {row.lots.map((lot) => (
                  <button key={lot.id} type="button" className={linkAction} onClick={() => onEdit(lot)}>
                    Upravit{lot.lotNumber ? ` ${lot.lotNumber}` : ""}
                  </button>
                ))}
              </div>
            </article>
          );
        })}
      </div>
      {movements.length > 0 && (
        <section className={`${cardClass} p-4`}>
          <h3 className="text-sm font-medium text-ink">Poslední pohyby</h3>
          <ul className="mt-2 space-y-1 text-sm text-muted">
            {movements.slice(0, 4).map((move) => (
              <li key={move.id}>
                {move.deltaKg > 0 ? "+" : ""}
                {move.deltaKg} kg {move.filamentTypeName} · {movementLabel(move.movementType)} ·{" "}
                {new Date(move.occurredAt).toLocaleDateString("cs-CZ")}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
