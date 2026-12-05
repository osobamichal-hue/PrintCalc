"use client";

import { useCallback, useEffect, useState } from "react";
import { EditorFrame } from "@/components/ui/EditorFrame";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid } from "@/lib/api";
import { documentHeading } from "@/lib/documents";
import { btnPrimary, btnSecondary, cardClass, inputClass, labelClass, linkAction, linkDanger } from "@/lib/ui";

type Printer = {
  id: number;
  name: string;
  kind: string;
  hourlyRate: number;
  kwhPerHour: number;
  startFeePerPrint: number;
  maxVolumeDescription: string | null;
  notes: string | null;
};

const kinds = ["Fff", "Sla"] as const;

type Floor = {
  shopStatus: string;
  nozzleTempC: number | null;
  bedTempC: number | null;
  chamberTempC: number | null;
  maintenanceDue: string | null;
  maintenanceNote: string | null;
  activeJob: {
    orderId: number;
    number: string;
    title: string;
    customerName: string;
    progressPercent: number | null;
    remainingHours: number | null;
  } | null;
};

type PlanJob = {
  orderId: number;
  number: string;
  title: string;
  printerId: number | null;
  printerName: string | null;
  start: string;
  hours: number;
};

const shopLabel: Record<string, string> = { Idle: "Volná", Printing: "Tiskne", Maintenance: "Údržba" };

const emptyForm = () => ({
  name: "",
  kind: "Fff",
  hourlyRate: 120,
  kwhPerHour: 0.08,
  startFeePerPrint: 15,
  maxVolumeDescription: "",
  notes: "",
});

export default function PrintersPage() {
  const [items, setItems] = useState<Printer[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [floor, setFloor] = useState<Record<number, Floor>>({});
  const [plan, setPlan] = useState<PlanJob[]>([]);

  const load = useCallback(async () => {
    setMsg(null);
    try {
      const [printers, workshop, schedule] = await Promise.all([
        apiJson<Printer[]>("/api/printers"),
        apiJson<(Printer & Floor)[]>("/api/workshop"),
        apiJson<PlanJob[]>("/api/print-schedule?days=4"),
      ]);
      setItems(printers);
      setPlan(schedule);
      const next: Record<number, Floor> = {};
      for (const row of workshop) {
        next[row.id] = {
          shopStatus: row.shopStatus,
          nozzleTempC: row.nozzleTempC,
          bedTempC: row.bedTempC,
          chamberTempC: row.chamberTempC,
          maintenanceDue: row.maintenanceDue,
          maintenanceNote: row.maintenanceNote,
          activeJob: row.activeJob,
        };
      }
      setFloor(next);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Chyba");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditId(null);
    setForm(emptyForm());
    setFormOpen(true);
  }

  function openEdit(p: Printer) {
    setEditId(p.id);
    setForm({
      name: p.name,
      kind: p.kind,
      hourlyRate: p.hourlyRate,
      kwhPerHour: p.kwhPerHour,
      startFeePerPrint: p.startFeePerPrint,
      maxVolumeDescription: p.maxVolumeDescription ?? "",
      notes: p.notes ?? "",
    });
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const body = {
      ...form,
      maxVolumeDescription: form.maxVolumeDescription || null,
      notes: form.notes || null,
    };
    try {
      if (editId) {
        await apiVoid(`/api/printers/${editId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiJson("/api/printers", { method: "POST", body: JSON.stringify(body) });
      }
      closeForm();
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  async function remove(id: number) {
    if (!confirm("Smazat tiskárnu?")) return;
    try {
      await apiVoid(`/api/printers/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Chyba");
    }
  }

  if (formOpen) {
    return (
      <EditorFrame
        title={editId ? "Upravit tiskárnu" : "Nová tiskárna"}
        onBack={closeForm}
        onSave={() => {
          const formEl = document.getElementById("printer-form") as HTMLFormElement | null;
          formEl?.requestSubmit();
        }}
      >
        {msg && <StatusBanner message={msg} />}
        <form id="printer-form" onSubmit={(e) => void save(e)} className="max-w-3xl grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            Název
            <input className={inputClass} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          </label>
          <label className={labelClass}>
            Technologie
            <select className={inputClass} value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}>
              {kinds.map((k) => (
                <option key={k} value={k}>{kindLabel(k)}</option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Sazba (Kč/h)
            <input type="number" step="0.01" className={inputClass} value={form.hourlyRate} onChange={(e) => setForm((f) => ({ ...f, hourlyRate: parseFloat(e.target.value) || 0 }))} />
          </label>
          <label className={labelClass}>
            Spotřeba (kWh/h)
            <input type="number" step="0.001" className={inputClass} value={form.kwhPerHour} onChange={(e) => setForm((f) => ({ ...f, kwhPerHour: parseFloat(e.target.value) || 0 }))} />
          </label>
          <label className={labelClass}>
            Poplatek za spuštění (Kč)
            <input type="number" step="0.01" className={inputClass} value={form.startFeePerPrint} onChange={(e) => setForm((f) => ({ ...f, startFeePerPrint: parseFloat(e.target.value) || 0 }))} />
          </label>
          <label className={labelClass}>
            Objem tisku
            <input className={inputClass} placeholder="např. 220×220×250 mm" value={form.maxVolumeDescription} onChange={(e) => setForm((f) => ({ ...f, maxVolumeDescription: e.target.value }))} />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            Poznámka
            <input className={inputClass} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </label>
        </form>
      </EditorFrame>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Tiskárny" description={`${items.length} ${items.length === 1 ? "stroj" : items.length >= 2 && items.length <= 4 ? "stroje" : "strojů"} v evidenci.`}>
        <button type="button" onClick={openNew} className={btnPrimary}>
          + Nová tiskárna
        </button>
      </PageHeader>

      {msg && !formOpen && <StatusBanner message={msg} />}

      {items.length === 0 ? (
        <p className="text-sm text-muted">
          Žádné tiskárny.{" "}
          <button type="button" className={linkAction} onClick={openNew}>
            Přidat
          </button>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((printer) => (
            <article key={printer.id} className={`${cardClass} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-ink">{printer.name}</h2>
                  <p className="text-sm text-muted">
                    {kindLabel(printer.kind)}
                    {printer.maxVolumeDescription ? ` · ${printer.maxVolumeDescription}` : ""}
                  </p>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-muted">Sazba</dt>
                  <dd className="font-display tabular-nums">{printer.hourlyRate} Kč/h</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Spotřeba</dt>
                  <dd className="font-display tabular-nums">{printer.kwhPerHour} kWh/h</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Spuštění</dt>
                  <dd className="font-display tabular-nums">{printer.startFeePerPrint} Kč</dd>
                </div>
              </dl>
              {printer.notes && <p className="mt-3 text-sm text-muted">{printer.notes}</p>}
              <FloorFields
                printerId={printer.id}
                floor={floor[printer.id]}
                onSaved={() => void load()}
                onError={(text) => setMsg(text)}
              />
              <div className="mt-3 flex gap-3">
                <button type="button" className={linkAction} onClick={() => openEdit(printer)}>
                  Upravit
                </button>
                <button type="button" className={linkDanger} onClick={() => void remove(printer.id)}>
                  Smazat
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <PrintPlan printers={items} jobs={plan} />
    </div>
  );
}

function FloorFields({
  printerId,
  floor,
  onSaved,
  onError,
}: {
  printerId: number;
  floor?: Floor;
  onSaved: () => void;
  onError: (message: string) => void;
}) {
  const [shopStatus, setShopStatus] = useState(floor?.shopStatus ?? "Idle");
  const [nozzle, setNozzle] = useState(floor?.nozzleTempC?.toString() ?? "");
  const [bed, setBed] = useState(floor?.bedTempC?.toString() ?? "");
  const [chamber, setChamber] = useState(floor?.chamberTempC?.toString() ?? "");
  const [due, setDue] = useState(floor?.maintenanceDue ? floor.maintenanceDue.slice(0, 10) : "");
  const [note, setNote] = useState(floor?.maintenanceNote ?? "");

  useEffect(() => {
    setShopStatus(floor?.shopStatus ?? "Idle");
    setNozzle(floor?.nozzleTempC?.toString() ?? "");
    setBed(floor?.bedTempC?.toString() ?? "");
    setChamber(floor?.chamberTempC?.toString() ?? "");
    setDue(floor?.maintenanceDue ? floor.maintenanceDue.slice(0, 10) : "");
    setNote(floor?.maintenanceNote ?? "");
  }, [floor]);

  async function saveFloor() {
    try {
      await apiVoid(`/api/printers/${printerId}/floor`, {
        method: "PUT",
        body: JSON.stringify({
          shopStatus,
          nozzleTempC: nozzle === "" ? null : parseInt(nozzle, 10),
          bedTempC: bed === "" ? null : parseInt(bed, 10),
          chamberTempC: chamber === "" ? null : parseInt(chamber, 10),
          maintenanceDue: due ? new Date(due).toISOString() : null,
          maintenanceNote: note || null,
        }),
      });
      onSaved();
    } catch (error) {
      onError(error instanceof Error ? error.message : "Chyba");
    }
  }

  const job = floor?.activeJob;
  return (
    <div className="mt-4 space-y-3 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-wash px-2 py-0.5 text-xs text-accent-text">{shopLabel[shopStatus] ?? shopStatus}</span>
        {job?.progressPercent != null && <span className="text-xs tabular-nums text-muted">{job.progressPercent} %</span>}
      </div>
      {job && (
        <div>
          <div className="text-sm text-ink">{documentHeading("order", job.number)}</div>
          <div className="text-xs text-muted">{job.title}</div>
          {job.progressPercent != null && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-page">
              <div className="h-full bg-accent" style={{ width: `${job.progressPercent}%` }} />
            </div>
          )}
          {job.remainingHours != null && <p className="mt-1 text-xs text-muted">Zbývá {formatHours(job.remainingHours)}</p>}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs text-muted">
          Tryska °C
          <input className={inputClass} type="number" value={nozzle} onChange={(e) => setNozzle(e.target.value)} />
        </label>
        <label className="text-xs text-muted">
          Podložka °C
          <input className={inputClass} type="number" value={bed} onChange={(e) => setBed(e.target.value)} />
        </label>
        <label className="text-xs text-muted">
          Komora °C
          <input className={inputClass} type="number" value={chamber} onChange={(e) => setChamber(e.target.value)} />
        </label>
      </div>
      <label className="block text-xs text-muted">
        Údržba do
        <input className={inputClass} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </label>
      <label className="block text-xs text-muted">
        Poznámka k údržbě
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <select className="h-11 rounded-xl border border-line bg-paper px-2 text-sm" value={shopStatus} onChange={(e) => setShopStatus(e.target.value)}>
          <option value="Idle">Volná</option>
          <option value="Printing">Tiskne</option>
          <option value="Maintenance">Údržba</option>
        </select>
        <button type="button" className={btnSecondary} onClick={() => void saveFloor()}>
          Uložit stav
        </button>
      </div>
    </div>
  );
}

function PrintPlan({ printers, jobs }: { printers: Printer[]; jobs: PlanJob[] }) {
  const days = Array.from({ length: 4 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + index);
    return day;
  });
  if (printers.length === 0) return null;
  return (
    <section className={`${cardClass} overflow-x-auto p-4`}>
      <h2 className="font-display text-base font-semibold">Plán tisku</h2>
      <table className="mt-3 w-full text-left text-sm">
        <thead className="text-xs text-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Tiskárna</th>
            {days.map((day) => (
              <th key={day.toISOString()} className="px-2 py-2 font-medium">
                {day.toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" })}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {printers.map((printer) => (
            <tr key={printer.id} className="border-t border-line align-top">
              <td className="py-2 pr-3 font-medium">{printer.name}</td>
              {days.map((day) => {
                const next = new Date(day);
                next.setDate(day.getDate() + 1);
                const cell = jobs.filter((job) => {
                  if (job.printerId !== printer.id) return false;
                  const start = new Date(job.start);
                  const end = new Date(start.getTime() + job.hours * 3600_000);
                  return start < next && end > day;
                });
                return (
                  <td key={day.toISOString()} className="px-2 py-2 text-xs text-muted">
                    {cell.map((job) => (
                      <div key={job.orderId}>{documentHeading("order", job.number)}</div>
                    ))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function formatHours(hours: number) {
  const total = Math.max(0, Math.round(hours * 60));
  const whole = Math.floor(total / 60);
  const minutes = total % 60;
  if (whole <= 0) return `${minutes} min`;
  return minutes ? `${whole} h ${minutes} min` : `${whole} h`;
}

function kindLabel(kind: string) {
  if (kind === "Fff" || kind === "FFF") return "FFF";
  if (kind === "Sla" || kind === "SLA") return "SLA";
  return kind;
}
