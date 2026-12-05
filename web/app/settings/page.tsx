"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiForm, apiJson, apiVoid, downloadFile } from "@/lib/api";
import { btnPrimary, btnSecondary, fieldClass, inputClass, labelClass } from "@/lib/ui";
import type { AppSettingRow } from "@/lib/types";

type RestoreResponse = {
  message: string;
  manifest?: {
    createdAt: string;
    databaseSizeBytes: number;
    customers: number;
    calculations: number;
    quotes: number;
    invoices: number;
  };
};

type Tier = { minPieces: string; discountPercent: string };

const STRUCTURED: { key: string; label: string; type?: "password" | "text" }[] = [
  { key: "Company.Name", label: "Název firmy" },
  { key: "Company.Address", label: "Adresa" },
  { key: "Company.Ico", label: "IČO" },
  { key: "Company.Dic", label: "DIČ" },
  { key: "Company.Email", label: "E-mail" },
  { key: "Company.Phone", label: "Telefon" },
  { key: "Company.Iban", label: "IBAN" },
  { key: "Company.Swift", label: "SWIFT" },
  { key: "Company.BankAccount", label: "Číslo účtu" },
  { key: "Company.PaymentMethod", label: "Výchozí platba" },
  { key: "ElectricityPricePerKwh", label: "Elektřina Kč/kWh" },
  { key: "ModelingHourlyRate", label: "Modelování Kč/h" },
  { key: "Calculation.DefaultSlicingFeePerModel", label: "Příprava dat Kč" },
  { key: "Calculation.PostProcessingHourlyRate", label: "Dokončení Kč/h" },
  { key: "Finance.CurrencyCode", label: "Měna" },
  { key: "Finance.CurrencySymbol", label: "Symbol měny" },
  { key: "Finance.DefaultVatRatePercent", label: "DPH %" },
  { key: "Company.DocumentVisualStyle", label: "Vzhled dokladů" },
  { key: "Ai.Gemini.ApiKey", label: "Gemini API klíč", type: "password" },
  { key: "Ai.Gemini.Model", label: "Gemini model" },
  { key: "Ai.Fallback.Endpoint", label: "Záložní endpoint" },
  { key: "Ai.Fallback.Model", label: "Záložní model" },
  { key: "PurchaseInvoice.MatchAutoThreshold", label: "Automatické párování od %" },
  { key: "PurchaseInvoice.MatchSuggestThreshold", label: "Návrh párování od %" },
];

const INVOICE_NUMBER_KEYS = [
  "Finance.InvoiceNumberPrefix",
  "Finance.InvoiceNumberSeriesList",
  "Finance.InvoiceNumberUseSeparator",
  "Finance.InvoiceNumberCounterDigits",
];

const STRUCTURED_KEYS = new Set(
  STRUCTURED.map((field) => field.key).concat("Calculation.QuantityDiscountTiers", ...INVOICE_NUMBER_KEYS)
);

function seriesKey(prefix: string) {
  const clean = prefix.replace(/[^0-9A-Za-z]/g, "_").toUpperCase() || "INV";
  return `Finance.InvoiceSeriesNext.${clean}`;
}

function parseSeries(list: string, fallback: string) {
  const options = list
    .split(/[,;\n\r]/)
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean);
  const unique = options.filter((item, index) => options.indexOf(item) === index);
  const prefix = fallback.trim().toUpperCase() || "INV";
  if (!unique.includes(prefix)) unique.unshift(prefix);
  return unique.length ? unique : ["INV"];
}

function parseTiers(raw: string | undefined): Tier[] {
  if (!raw?.trim()) return [{ minPieces: "1", discountPercent: "0" }];
  const tiers: Tier[] = [];
  for (const part of raw.split(";")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    tiers.push({ minPieces: part.slice(0, idx).trim(), discountPercent: part.slice(idx + 1).trim() });
  }
  return tiers.length ? tiers : [{ minPieces: "1", discountPercent: "0" }];
}

function formatTiers(tiers: Tier[]) {
  return tiers
    .map((tier) => `${tier.minPieces.trim() || "1"}:${tier.discountPercent.trim() || "0"}`)
    .join(";");
}

export default function SettingsPage() {
  const [rows, setRows] = useState<AppSettingRow[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([{ minPieces: "1", discountPercent: "0" }]);
  const [msg, setMsg] = useState<string | null>(null);
  const [msgVariant, setMsgVariant] = useState<"warning" | "error" | "info" | "success">("info");
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const next = await apiJson<AppSettingRow[]>("/api/settings");
      setRows(next);
      setTiers(parseTiers(next.find((row) => row.key === "Calculation.QuantityDiscountTiers")?.value));
    } catch (e) {
      setMsgVariant("error");
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function setVal(key: string, value: string) {
    setRows((current) => {
      if (current.some((row) => row.key === key)) {
        return current.map((row) => (row.key === key ? { ...row, value } : row));
      }
      return [...current, { key, value }];
    });
  }

  function updateTiers(next: Tier[]) {
    setTiers(next);
    setVal("Calculation.QuantityDiscountTiers", formatTiers(next));
  }

  async function save() {
    setMsg(null);
    try {
      const payload = rows.some((row) => row.key === "Calculation.QuantityDiscountTiers")
        ? rows.map((row) =>
            row.key === "Calculation.QuantityDiscountTiers" ? { ...row, value: formatTiers(tiers) } : row
          )
        : [...rows, { key: "Calculation.QuantityDiscountTiers", value: formatTiers(tiers) }];
      await apiVoid("/api/settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setMsgVariant("success");
      setMsg("Nastavení uloženo.");
      await load();
    } catch (e) {
      setMsgVariant("error");
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }

  async function createBackup() {
    setBackupBusy(true);
    setMsg(null);
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, "").replace(" ", "_");
      await downloadFile("/api/backup/download", `PrintCalc_Backup_${stamp}.zip`);
      setMsgVariant("success");
      setMsg("Záloha byla stažena. Uložte soubor ZIP na bezpečné místo.");
    } catch (e) {
      setMsgVariant("error");
      setMsg(e instanceof Error ? e.message : "Záloha selhala");
    } finally {
      setBackupBusy(false);
    }
  }

  async function restoreBackup(file: File) {
    if (!confirm("Obnovit ze zálohy přepíše aktuální databázi a datovou složku aplikace.\n\nPokračovat?")) return;
    setRestoreBusy(true);
    setMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiForm<RestoreResponse>("/api/backup/restore", fd);
      setMsgVariant("success");
      const manifest = res.manifest;
      const detail = manifest
        ? ` Záloha z ${new Date(manifest.createdAt).toLocaleString("cs-CZ")} — ${manifest.customers} zákazníků, ${manifest.calculations} kalkulací, ${manifest.invoices} faktur.`
        : "";
      setMsg(res.message + detail);
      await load();
    } catch (e) {
      setMsgVariant("error");
      setMsg(e instanceof Error ? e.message : "Obnova selhala");
    } finally {
      setRestoreBusy(false);
      if (restoreInputRef.current) restoreInputRef.current.value = "";
    }
  }

  const advanced = rows.filter(
    (row) => !STRUCTURED_KEYS.has(row.key) && !row.key.startsWith("Finance.InvoiceSeriesNext.")
  );
  const invoicePrefix = rows.find((row) => row.key === "Finance.InvoiceNumberPrefix")?.value ?? "INV";
  const invoiceSeries = parseSeries(
    rows.find((row) => row.key === "Finance.InvoiceNumberSeriesList")?.value ?? "",
    invoicePrefix
  );
  const invoiceDigits = Math.min(
    3,
    Math.max(1, parseInt(rows.find((row) => row.key === "Finance.InvoiceNumberCounterDigits")?.value ?? "3", 10) || 3)
  );
  const invoiceSeparator = (rows.find((row) => row.key === "Finance.InvoiceNumberUseSeparator")?.value ?? "true") !== "false";

  function fields(keys: string[]) {
    return STRUCTURED.filter((field) => keys.includes(field.key)).map((field) => {
      const row = rows.find((item) => item.key === field.key) ?? { key: field.key, value: "" };
      return (
        <label key={field.key} className={labelClass}>
          {field.label}
          <input
            className={inputClass}
            type={field.type ?? "text"}
            value={row.value}
            onChange={(e) => setVal(field.key, e.target.value)}
          />
        </label>
      );
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Nastavení" description="Firma, ceny, doklady, import přijatých faktur a záloha." />
      {msg && <StatusBanner message={msg} variant={msgVariant} />}

      <Section title="Firma">
        <div className="grid gap-3 md:grid-cols-2">{fields(["Company.Name", "Company.Address", "Company.Ico", "Company.Dic", "Company.Email", "Company.Phone", "Company.Iban", "Company.Swift", "Company.BankAccount", "Company.PaymentMethod"])}</div>
      </Section>

      <Section title="Ceny">
        <div className="grid gap-3 md:grid-cols-2">
          {fields(["ElectricityPricePerKwh", "ModelingHourlyRate", "Calculation.DefaultSlicingFeePerModel", "Calculation.PostProcessingHourlyRate"])}
        </div>
        <div className="mt-4 space-y-2">
          <p className="text-xs text-zinc-500">Množstevní sleva ze subtotalu před marží. Každý řádek platí od uvedeného počtu kusů.</p>
          {tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-end gap-2">
              <label className={labelClass}>
                Od kusů
                <input
                  className={`${inputClass} w-28`}
                  value={tier.minPieces}
                  onChange={(e) => updateTiers(tiers.map((item, i) => (i === index ? { ...item, minPieces: e.target.value } : item)))}
                />
              </label>
              <label className={labelClass}>
                Sleva %
                <input
                  className={`${inputClass} w-28`}
                  value={tier.discountPercent}
                  onChange={(e) => updateTiers(tiers.map((item, i) => (i === index ? { ...item, discountPercent: e.target.value } : item)))}
                />
              </label>
              {tiers.length > 1 && (
                <button type="button" className={btnSecondary} onClick={() => updateTiers(tiers.filter((_, i) => i !== index))}>
                  Odebrat
                </button>
              )}
            </div>
          ))}
          <button type="button" className={btnSecondary} onClick={() => updateTiers([...tiers, { minPieces: "", discountPercent: "" }])}>
            Přidat pásmo
          </button>
        </div>
      </Section>

      <Section title="Doklady">
        <div className="grid gap-3 md:grid-cols-2">{fields(["Finance.CurrencyCode", "Finance.CurrencySymbol", "Finance.DefaultVatRatePercent", "Company.DocumentVisualStyle"])}</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className={labelClass}>
            Výchozí řada
            <input
              className={inputClass}
              value={invoicePrefix}
              placeholder="např. FA"
              onChange={(e) => setVal("Finance.InvoiceNumberPrefix", e.target.value.toUpperCase())}
            />
          </label>
          <label className={labelClass}>
            Další řady
            <input
              className={inputClass}
              value={rows.find((row) => row.key === "Finance.InvoiceNumberSeriesList")?.value ?? ""}
              placeholder="FA, 2026"
              onChange={(e) => setVal("Finance.InvoiceNumberSeriesList", e.target.value.toUpperCase())}
            />
          </label>
          <label className={labelClass}>
            Počet číslic
            <select
              className={inputClass}
              value={invoiceDigits}
              onChange={(e) => setVal("Finance.InvoiceNumberCounterDigits", e.target.value)}
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={invoiceSeparator}
              onChange={(e) => setVal("Finance.InvoiceNumberUseSeparator", e.target.checked ? "true" : "false")}
            />
            Pomlčka mezi řadou a číslem
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {invoiceSeries.map((series) => (
            <label key={series} className={labelClass}>
              Další číslo řady {series}
              <input
                type="number"
                min={1}
                className={inputClass}
                value={rows.find((row) => row.key === seriesKey(series))?.value ?? ""}
                placeholder="automaticky"
                onChange={(e) => setVal(seriesKey(series), e.target.value)}
              />
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">
          Řada 2026, tři číslice a bez pomlčky dá číslo 2026001. Vyplněné další číslo dostane příští faktura v té řadě.
        </p>
      </Section>

      <Section title="Import přijatých faktur">
        <div className="grid gap-3 md:grid-cols-2">
          {fields(["Ai.Gemini.ApiKey", "Ai.Gemini.Model", "Ai.Fallback.Endpoint", "Ai.Fallback.Model", "PurchaseInvoice.MatchAutoThreshold", "PurchaseInvoice.MatchSuggestThreshold"])}
        </div>
      </Section>

      <Section title="Záloha a obnova">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          ZIP obsahuje databázi, nastavení a datovou složku. Stejný formát používá desktopová aplikace.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" disabled={backupBusy || restoreBusy} onClick={() => void createBackup()} className={btnPrimary}>
            {backupBusy ? "Vytvářím zálohu…" : "Stáhnout zálohu"}
          </button>
          <button type="button" disabled={backupBusy || restoreBusy} onClick={() => restoreInputRef.current?.click()} className={btnSecondary}>
            {restoreBusy ? "Obnovuji…" : "Obnovit ze zálohy"}
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void restoreBackup(file);
            }}
          />
        </div>
      </Section>

      <button type="button" onClick={() => void save()} className={btnPrimary}>
        Uložit nastavení
      </button>

      <details className="rounded-xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink">Pokročilé klíče</summary>
        <p className="mt-2 text-xs text-zinc-500">Cesty, vzhled aplikace a ostatní hodnoty, které nemají vlastní pole výše.</p>
        <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {advanced.map((row) => (
                <tr key={row.key}>
                  <td className="whitespace-nowrap px-3 py-1 font-mono text-xs text-zinc-500">{row.key}</td>
                  <td className="px-2 py-1">
                    <input
                      className={fieldClass}
                      value={row.value}
                      onChange={(e) => setVal(row.key, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line p-4">
      <h2 className="mb-3 text-sm font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
