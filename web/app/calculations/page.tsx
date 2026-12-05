"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DocumentChain } from "@/components/DocumentChain";
import { DocumentSheet, kc } from "@/components/DocumentSheet";
import { EditorFrame } from "@/components/ui/EditorFrame";
import { ModelPreview3D } from "@/components/ModelPreview3D";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid, downloadUrl } from "@/lib/api";
import { formatMaterial } from "@/components/DocumentBoard";
import { btnPrimary, cardClass, fieldClass, labelClass, linkAction, linkDanger, linkMuted } from "@/lib/ui";
import type { Lookups } from "@/lib/types";

type CalcRow = {
  id: number;
  title: string;
  customerId: number | null;
  totalWithMargin: number;
  createdAt: string;
  materialLabel?: string | null;
  materialGrams?: number;
};

type PriceQuote = {
  printRuns: number;
  materialCost: number;
  printCost: number;
  energyCost: number;
  modelDesignCost: number;
  startFeeCost: number;
  slicingFeeCost: number;
  postProcessingCost: number;
  wasteCoefficientPercent: number;
  quantityDiscountPercent: number;
  quantityDiscountAmount: number;
  subtotal: number;
  discountedSubtotal: number;
  totalWithMargin: number;
  unitPriceForRequestedPiece: number;
};

type ModelMetadata = {
  estimatedMaterialGrams: number | null;
  estimatedPrintHours: number | null;
  bboxXmm: number | null;
  bboxYmm: number | null;
  bboxZmm: number | null;
  volumeCm3: number | null;
  warnings: string[];
};

const emptyForm = () => ({
  id: null as number | null,
  customerId: null as number | null,
  filamentTypeId: null as number | null,
  printerId: null as number | null,
  printModelId: null as number | null,
  sourceModelPath: "",
  materialGrams: 50,
  printHours: 2,
  piecesPerBuild: 1,
  requiredPieces: 1,
  marginPercent: 15,
  customerSuppliedMaterial: false,
  includeModelDesign: true,
  modelDesignHours: 0,
  modelDesignHourlyRate: 0,
  slicingFeePerModel: 100,
  postProcessingHours: 0,
  postProcessingHourlyRate: 350,
  wasteCoefficientPercent: 0,
  title: "Kalkulace",
  quotePrintDescriptionOverride: "",
});

export default function CalculationsPage() {
  const router = useRouter();
  const openedFromQuery = useRef(false);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [list, setList] = useState<CalcRow[]>([]);
  const [form, setForm] = useState(emptyForm());
  const [preview, setPreview] = useState<PriceQuote | null>(null);
  const [modelMeta, setModelMeta] = useState<ModelMetadata | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [savedTotal, setSavedTotal] = useState<number | null>(null);
  const [stockKg, setStockKg] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const loadLookups = useCallback(async () => {
    setLookups(await apiJson<Lookups>("/api/lookups"));
  }, []);

  const loadList = useCallback(async () => {
    setList(await apiJson<CalcRow[]>("/api/calculations"));
  }, []);

  const refresh = useCallback(async () => {
    setMsg(null);
    try {
      await loadLookups();
      await loadList();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, [loadList, loadLookups]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!form.printModelId) {
      setModelMeta(null);
      return;
    }
    const q = form.filamentTypeId ? `?filamentTypeId=${form.filamentTypeId}` : "";
    void apiJson<ModelMetadata>(`/api/print-models/${form.printModelId}/metadata${q}`)
      .then((meta) => {
        setModelMeta(meta);
        setForm((f) => ({
          ...f,
          materialGrams: meta.estimatedMaterialGrams ?? f.materialGrams,
          printHours: meta.estimatedPrintHours ?? f.printHours,
        }));
        if (meta.warnings?.length) setMsg(meta.warnings.join(" · "));
      })
      .catch(() => setModelMeta(null));
  }, [form.printModelId, form.filamentTypeId]);

  useEffect(() => {
    if (!form.filamentTypeId || form.customerSuppliedMaterial) {
      setStockKg(null);
      return;
    }
    let cancel = false;
    void apiJson<{ remainingWeightKg: number }[]>(
      `/api/filament-stocks?typeId=${form.filamentTypeId}&activeOnly=true`
    )
      .then((rows) => {
        if (!cancel) setStockKg(rows.reduce((sum, row) => sum + row.remainingWeightKg, 0));
      })
      .catch(() => {
        if (!cancel) setStockKg(null);
      });
    return () => {
      cancel = true;
    };
  }, [form.filamentTypeId, form.customerSuppliedMaterial]);

  function openNewForm() {
    setForm(emptyForm());
    setPreview(null);
    setMsg(null);
    setSavedTotal(null);
    setViewing(false);
    setFormOpen(true);
  }

  function closeForm() {
    setViewing(false);
    setSavedTotal(null);
    setFormOpen(false);
    setPreview(null);
  }

  function bodyFromForm() {
    return {
      customerId: form.customerId,
      filamentTypeId: form.filamentTypeId,
      printerId: form.printerId,
      printModelId: form.printModelId,
      sourceModelPath: form.sourceModelPath || null,
      materialGrams: form.materialGrams,
      printHours: form.printHours,
      piecesPerBuild: form.piecesPerBuild,
      requiredPieces: form.requiredPieces,
      marginPercent: form.marginPercent,
      customerSuppliedMaterial: form.customerSuppliedMaterial,
      includeModelDesign: form.includeModelDesign,
      modelDesignHours: form.modelDesignHours,
      modelDesignHourlyRate: form.modelDesignHourlyRate,
      slicingFeePerModel: form.slicingFeePerModel,
      postProcessingHours: form.postProcessingHours,
      postProcessingHourlyRate: form.postProcessingHourlyRate,
      wasteCoefficientPercent: form.wasteCoefficientPercent,
      title: form.title,
      quotePrintDescriptionOverride: form.quotePrintDescriptionOverride || null,
    };
  }

  async function runPreview(silent = false) {
    if (!silent) setMsg(null);
    try {
      const q = await apiJson<PriceQuote>("/api/calculations/preview", {
        method: "POST",
        body: JSON.stringify(bodyFromForm()),
      });
      setPreview(q);
    } catch (e) {
      if (!silent) {
        setMsg(e instanceof Error ? e.message : "Chyba");
        setPreview(null);
      }
    }
  }

  useEffect(() => {
    if (!formOpen) return;
    const timer = window.setTimeout(() => {
      void runPreview(true);
    }, 400);
    return () => window.clearTimeout(timer);
    // Přepočet sleduje pole formuláře, ne identitu funkce.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    formOpen,
    form.customerId,
    form.filamentTypeId,
    form.printerId,
    form.printModelId,
    form.materialGrams,
    form.printHours,
    form.piecesPerBuild,
    form.requiredPieces,
    form.marginPercent,
    form.customerSuppliedMaterial,
    form.includeModelDesign,
    form.modelDesignHours,
    form.modelDesignHourlyRate,
    form.slicingFeePerModel,
    form.postProcessingHours,
    form.postProcessingHourlyRate,
    form.wasteCoefficientPercent,
  ]);

  async function issueStockFromCalc() {
    if (!form.id) return;
    setMsg(null);
    try {
      await apiVoid(`/api/calculations/${form.id}/issue-stock`, { method: "POST" });
      setMsg("Materiál byl vydán ze skladu.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function save() {
    setMsg(null);
    try {
      if (form.id) {
        await apiVoid(`/api/calculations/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(bodyFromForm()),
        });
      } else {
        await apiJson("/api/calculations", {
          method: "POST",
          body: JSON.stringify(bodyFromForm()),
        });
      }
      closeForm();
      setForm(emptyForm());
      await loadList();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function loadOne(id: number) {
    setMsg(null);
    try {
      const c = await apiJson<Record<string, unknown>>(`/api/calculations/${id}`);
      setForm({
        id: c.id as number,
        customerId: (c.customerId as number) ?? null,
        filamentTypeId: (c.filamentTypeId as number) ?? null,
        printerId: (c.printerId as number) ?? null,
        printModelId: (c.printModelId as number) ?? null,
        sourceModelPath: (c.sourceModelPath as string) ?? "",
        materialGrams: Number(c.materialGrams),
        printHours: Number(c.printHours),
        piecesPerBuild: Number(c.piecesPerBuild),
        requiredPieces: Number(c.requiredPieces),
        marginPercent: Number(c.marginPercent),
        customerSuppliedMaterial: Boolean(c.customerSuppliedMaterial),
        includeModelDesign: Boolean(c.includeModelDesign),
        modelDesignHours: Number(c.modelDesignHours),
        modelDesignHourlyRate: Number(c.modelDesignHourlyRate),
        slicingFeePerModel: Number(c.slicingFeePerModel ?? 100),
        postProcessingHours: Number(c.postProcessingHours ?? 0),
        postProcessingHourlyRate: Number(c.postProcessingHourlyRate ?? 350),
        wasteCoefficientPercent: Number(c.wasteCoefficientPercent ?? 0),
        title: String(c.title),
        quotePrintDescriptionOverride: String(c.quotePrintDescriptionOverride ?? ""),
      });
      setSavedTotal(Number(c.totalWithMargin) || 0);
      setPreview(null);
      setFormOpen(true);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function offerQuote() {
    setMsg(null);
    if (!form.customerId) {
      setMsg("Pro nabídku vyberte zákazníka. Kalkulace sama o sobě zákazníka nepotřebuje.");
      return;
    }
    try {
      let id = form.id;
      if (id) {
        await apiVoid(`/api/calculations/${id}`, {
          method: "PUT",
          body: JSON.stringify(bodyFromForm()),
        });
      } else {
        const created = await apiJson<{ id: number }>("/api/calculations", {
          method: "POST",
          body: JSON.stringify(bodyFromForm()),
        });
        id = created.id;
      }
      const quote = await apiJson<{ id: number }>("/api/quotes/from-calculations", {
        method: "POST",
        body: JSON.stringify({
          calculationIds: [id],
          detailed: true,
          customerId: form.customerId,
        }),
      });
      router.push(`/quotes/${quote.id}`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  useEffect(() => {
    if (!lookups || openedFromQuery.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      openedFromQuery.current = true;
      openNewForm();
      return;
    }
    const view = params.get("view");
    const open = view || params.get("open");
    if (view) setViewing(true);
    if (!open) return;
    const id = parseInt(open, 10);
    if (!Number.isFinite(id)) return;
    openedFromQuery.current = true;
    void loadOne(id);
    // Otevření z adresy má proběhnout jednou po načtení číselníků.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookups]);

  async function del(id: number) {
    if (!confirm("Smazat kalkulaci?")) return;
    try {
      await apiVoid(`/api/calculations/${id}`, { method: "DELETE" });
      if (form.id === id) closeForm();
      await loadList();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  if (!lookups) return <p className="text-muted">Načítám…</p>;

  if (formOpen && viewing) {
    const customer = lookups.customers.find((row) => row.id === form.customerId)?.name ?? "—";
    const filament = lookups.filamentTypes.find((row) => row.id === form.filamentTypeId)?.name ?? "—";
    const printer = lookups.printers.find((row) => row.id === form.printerId)?.name ?? "—";
    const model = lookups.printModels.find((row) => row.id === form.printModelId)?.name ?? "—";
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <button type="button" onClick={closeForm} className="text-sm text-accent hover:underline">
              ← Zpět na seznam
            </button>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{form.title || "Kalkulace"}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {form.id && (
              <a href={downloadUrl(`/api/calculations/${form.id}/pdf`)} target="_blank" rel="noreferrer" className="rounded-lg border border-line bg-paper px-3 py-1.5 text-sm text-ink hover:bg-wash">
                PDF
              </a>
            )}
            <button type="button" onClick={() => setViewing(false)} className={btnPrimary}>
              Upravit
            </button>
          </div>
        </div>
        {msg && <StatusBanner message={msg} />}
        <DocumentChain kind="calculation" id={form.id} />
        <DocumentSheet
          facts={[
            { label: "Zákazník", value: customer },
            { label: "Materiál", value: filament },
            { label: "Tiskárna", value: printer },
            { label: "Model", value: model },
            { label: "Hmotnost", value: `${form.materialGrams} g` },
            { label: "Čas tisku", value: `${form.printHours} h` },
            { label: "Kusů na podložce", value: String(form.piecesPerBuild) },
            { label: "Požadováno", value: `${form.requiredPieces} ks` },
          ]}
          extra={
            preview && preview.totalWithMargin > 0 && (
              <p className="text-sm text-muted">
                Tisků {preview.printRuns} · materiál {kc(preview.materialCost)} · stroj {kc(preview.printCost)} · energie {kc(preview.energyCost)} · model {kc(preview.modelDesignCost)} · spuštění {kc(preview.startFeeCost)} · příprava {kc(preview.slicingFeeCost)} · dokončení {kc(preview.postProcessingCost)}
                {preview.quantityDiscountAmount > 0 ? ` · sleva −${kc(preview.quantityDiscountAmount)}` : ""}
                {" · "}
                {kc(preview.unitPriceForRequestedPiece)} / ks
              </p>
            )
          }
          total={preview && preview.totalWithMargin > 0 ? kc(preview.totalWithMargin) : savedTotal != null ? kc(savedTotal) : "…"}
        />
        <div className="flex flex-col items-start gap-2">
          <button type="button" onClick={() => void offerQuote()} className={linkAction}>
            Nabídnout
          </button>
        </div>
      </div>
    );
  }

  if (formOpen) {
    return (
    <EditorFrame
      title={form.id ? `Kalkulace ${form.title || "#" + form.id}` : "Nová kalkulace"}
      onBack={closeForm}
      onSave={() => void save()}
    >
            {msg && <StatusBanner message={msg} />}
            <DocumentChain kind="calculation" id={form.id} />

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
            <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Zákazník
                <select
                  className={fieldClass}
                  value={form.customerId ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      customerId: e.target.value ? parseInt(e.target.value, 10) : null,
                    }))
                  }
                >
                  <option value="">Nevybráno</option>
                  {lookups.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[13px] text-muted">
                Filament
                <select
                  className={fieldClass}
                  value={form.filamentTypeId ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      filamentTypeId: e.target.value ? parseInt(e.target.value, 10) : null,
                    }))
                  }
                >
                  <option value="">Nevybráno</option>
                  {lookups.filamentTypes.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[13px] text-muted">
                Tiskárna
                <select
                  className={fieldClass}
                  value={form.printerId ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      printerId: e.target.value ? parseInt(e.target.value, 10) : null,
                    }))
                  }
                >
                  <option value="">Nevybráno</option>
                  {lookups.printers.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-[13px] text-muted">
                Model (DB)
                <select
                  className={fieldClass}
                  value={form.printModelId ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      printModelId: e.target.value ? parseInt(e.target.value, 10) : null,
                    }))
                  }
                >
                  <option value="">Nevybráno</option>
                  {lookups.printModels.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {form.printModelId && (
              <div className="mt-3 space-y-2">
                <ModelPreview3D
                  modelId={form.printModelId}
                  fileType={lookups.printModels.find((m) => m.id === form.printModelId)?.fileType}
                />
                {modelMeta && (modelMeta.bboxXmm || modelMeta.volumeCm3) && (
                  <p className="text-[13px] text-muted">
                    {modelMeta.bboxXmm
                      ? `Rozměry: ${modelMeta.bboxXmm}×${modelMeta.bboxYmm}×${modelMeta.bboxZmm} mm`
                      : ""}
                    {modelMeta.volumeCm3 ? ` · Objem: ${modelMeta.volumeCm3} cm³` : ""}
                  </p>
                )}
              </div>
            )}

            <label className={`${labelClass} mt-3 block`}>
              Název
              <input
                className={fieldClass}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </label>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="text-[13px] text-muted">
                Materiál (g)
                <input
                  type="number"
                  className={fieldClass}
                  value={form.materialGrams}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      materialGrams: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                Čas tisku (h)
                <input
                  type="number"
                  step="0.01"
                  className={fieldClass}
                  value={form.printHours}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      printHours: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                ks / podložka
                <input
                  type="number"
                  className={fieldClass}
                  value={form.piecesPerBuild}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      piecesPerBuild: parseInt(e.target.value, 10) || 1,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                Požadováno ks
                <input
                  type="number"
                  className={fieldClass}
                  value={form.requiredPieces}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      requiredPieces: parseInt(e.target.value, 10) || 1,
                    }))
                  }
                />
              </label>
            </div>

            <details className="mt-4 rounded-lg border border-line px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium text-ink">
                Další náklady
              </summary>
              <p className="mt-1 text-[13px] text-muted">
                Marže, příprava dat, zmetkovitost, dokončení a modelování. Předvyplněné hodnoty jdou změnit jen pro tuto kalkulaci.
              </p>
            <label className="mt-3 block text-[13px] text-muted">
              Marže %
              <input
                type="number"
                className={fieldClass}
                value={form.marginPercent}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    marginPercent: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </label>

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <label className="text-[13px] text-muted">
                Příprava dat (Kč)
                <input
                  type="number"
                  className={fieldClass}
                  value={form.slicingFeePerModel}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      slicingFeePerModel: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                Zmetkovitost (%)
                <input
                  type="number"
                  className={fieldClass}
                  value={form.wasteCoefficientPercent}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      wasteCoefficientPercent: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                Dokončení (h)
                <input
                  type="number"
                  step="0.01"
                  className={fieldClass}
                  value={form.postProcessingHours}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      postProcessingHours: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
              <label className="text-[13px] text-muted">
                Dokončení Kč/h
                <input
                  type="number"
                  className={fieldClass}
                  value={form.postProcessingHourlyRate}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      postProcessingHourlyRate: parseFloat(e.target.value) || 0,
                    }))
                  }
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-ink">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.customerSuppliedMaterial}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      customerSuppliedMaterial: e.target.checked,
                    }))
                  }
                />
                Materiál zákazníka
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.includeModelDesign}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, includeModelDesign: e.target.checked }))
                  }
                />
                Modelování
              </label>
            </div>

            {form.includeModelDesign && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-[13px] text-muted">
                  Modelování (h)
                  <input
                    type="number"
                    step="0.01"
                    className={fieldClass}
                    value={form.modelDesignHours}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        modelDesignHours: parseFloat(e.target.value) || 0,
                      }))
                    }
                  />
                </label>
                <label className="text-[13px] text-muted">
                  Kč/h modelování (0 = výchozí)
                  <input
                    type="number"
                    className={fieldClass}
                    value={form.modelDesignHourlyRate}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        modelDesignHourlyRate: parseFloat(e.target.value) || 0,
                      }))
                    }
                  />
                </label>
              </div>
            )}
            </details>

            </div>

            <aside className="space-y-3 lg:sticky lg:top-4">
              <PriceBreakdown preview={preview} savedTotal={savedTotal} pieces={form.requiredPieces} />
              <Availability
                supplied={form.customerSuppliedMaterial}
                stockKg={stockKg}
                needGrams={form.materialGrams * form.requiredPieces}
                printer={lookups?.printers.find((row) => row.id === form.printerId)?.name ?? null}
              />
              <p className="text-xs text-muted">
                <Link href="/settings" className={linkAction}>
                  Sazby dílny
                </Link>
              </p>
              <div className="flex flex-col items-start gap-2">
                <button type="button" onClick={() => void offerQuote()} className={linkAction}>
                  Vytvořit nabídku
                </button>
                {form.id && !form.customerSuppliedMaterial && form.filamentTypeId && (
                  <button type="button" onClick={() => void issueStockFromCalc()} className={linkDanger}>
                    Vydat ze skladu
                  </button>
                )}
              </div>
            </aside>
            </div>
    </EditorFrame>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Kalkulace" description={`${list.length} v evidenci. Nabídka z kalkulace vznikne jen tlačítkem.`}>
        <button type="button" onClick={openNewForm} className={btnPrimary}>
          + Nová kalkulace
        </button>
      </PageHeader>

      {msg && <StatusBanner message={msg} />}

      {list.length === 0 ? (
        <p className="text-sm text-muted">
          Zatím žádné kalkulace.{" "}
          <button type="button" className={linkAction} onClick={openNewForm}>
            Vytvořit první
          </button>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const material = formatMaterial(c.materialGrams);
            return (
              <article key={c.id} className={`${cardClass} p-3`}>
                <div className="font-medium text-ink">{c.title}</div>
                {(c.materialLabel || material) && (
                  <div className="mt-1 text-xs text-muted">
                    {c.materialLabel}
                    {c.materialLabel && material ? " · " : ""}
                    {material}
                  </div>
                )}
                <div className="mt-2 font-display text-sm tabular-nums text-ink">{c.totalWithMargin} Kč</div>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
                  <button type="button" className={linkAction} onClick={() => { setViewing(true); void loadOne(c.id); }}>
                    Prohlédnout
                  </button>
                  <button type="button" className={linkMuted} onClick={() => { setViewing(false); void loadOne(c.id); }}>
                    Upravit
                  </button>
                  <a href={downloadUrl(`/api/calculations/${c.id}/pdf`)} target="_blank" rel="noreferrer" className={linkMuted}>
                    PDF
                  </a>
                  <button type="button" className={linkDanger} onClick={() => void del(c.id)}>
                    Smazat
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PriceBreakdown({
  preview,
  savedTotal,
  pieces,
}: {
  preview: PriceQuote | null;
  savedTotal: number | null;
  pieces: number;
}) {
  const live = preview && preview.totalWithMargin > 0 ? preview : null;
  const total = live ? live.totalWithMargin : savedTotal;
  const rows = live
    ? [
        ["Materiál", live.materialCost],
        ["Elektřina", live.energyCost],
        ["Opotřebení stroje", live.printCost],
        ["Spuštění", live.startFeeCost],
        ["Příprava", live.slicingFeeCost],
        ["Dokončení", live.postProcessingCost],
        ["Modelování", live.modelDesignCost],
      ].filter((row) => Number(row[1]) > 0)
    : [];
  return (
    <div className="rounded-2xl border border-line bg-paper p-4">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Cena bez DPH</p>
      <p className="font-display mt-1 text-3xl font-semibold tabular-nums text-ink">
        {total == null ? "…" : `${Math.round(total)} Kč`}
      </p>
      {live && pieces > 0 && (
        <p className="mt-1 text-sm text-muted">{Math.round(live.unitPriceForRequestedPiece)} Kč za kus</p>
      )}
      {rows.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {rows.map(([label, value]) => (
            <li key={String(label)} className="flex justify-between gap-3">
              <span className="text-muted">{label}</span>
              <span className="tabular-nums">{Math.round(Number(value))} Kč</span>
            </li>
          ))}
          {live && live.quantityDiscountAmount > 0 && (
            <li className="flex justify-between gap-3">
              <span className="text-muted">Sleva {live.quantityDiscountPercent} %</span>
              <span className="tabular-nums">−{Math.round(live.quantityDiscountAmount)} Kč</span>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function Availability({
  supplied,
  stockKg,
  needGrams,
  printer,
}: {
  supplied: boolean;
  stockKg: number | null;
  needGrams: number;
  printer: string | null;
}) {
  if (!supplied && stockKg == null && !printer) return null;
  const enough = stockKg != null && stockKg * 1000 >= needGrams;
  return (
    <div className="rounded-2xl border border-line bg-paper p-4 text-sm">
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">Dostupnost</p>
      <p className="mt-2 text-ink">
        {supplied
          ? "Materiál dodá zákazník"
          : stockKg == null
            ? "Materiál není vybraný"
            : `Na skladě ${stockKg.toLocaleString("cs-CZ")} kg${enough ? ", stačí" : ""}`}
      </p>
      {printer && <p className="mt-1 text-muted">Tiskárna {printer}</p>}
    </div>
  );
}
