"use client";

import { useCallback, useEffect, useState } from "react";
import { EditorFrame, FormSection } from "@/components/ui/EditorFrame";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { apiJson, apiVoid } from "@/lib/api";
import { btnPrimary, cardClass, inputClass, labelClass, linkAction, linkDanger } from "@/lib/ui";
import type { Customer, CustomerWrite } from "@/lib/types";

const emptyForm = (): CustomerWrite => ({
  name: "",
  companyId: "",
  vatId: "",
  street: "",
  city: "",
  zip: "",
  email: "",
  phone: "",
  invoiceDueDays: 14,
  preferredPaymentMethod: "Převodem",
});

export default function CustomersPage() {
  const [items, setItems] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<CustomerWrite>(emptyForm());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await apiJson<Customer[]>("/api/customers"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Chyba načtení");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function openNew() {
    setEditId(null);
    setForm(emptyForm());
    setStatus(null);
    setFormOpen(true);
  }

  function openEdit(c: Customer) {
    setEditId(c.id);
    setForm({
      name: c.name,
      companyId: c.companyId ?? "",
      vatId: c.vatId ?? "",
      street: c.street ?? "",
      city: c.city ?? "",
      zip: c.zip ?? "",
      email: c.email ?? "",
      phone: c.phone ?? "",
      invoiceDueDays: c.invoiceDueDays ?? 14,
      preferredPaymentMethod: c.preferredPaymentMethod ?? "Převodem",
    });
    setStatus(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setStatus(null);
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    if (!form.name?.trim()) {
      setStatus("Vyplňte alespoň název zákazníka.");
      return;
    }
    const body = {
      name: form.name.trim(),
      companyId: form.companyId || null,
      vatId: form.vatId || null,
      street: form.street || null,
      city: form.city || null,
      zip: form.zip || null,
      email: form.email || null,
      phone: form.phone || null,
      invoiceDueDays: form.invoiceDueDays ?? null,
      preferredPaymentMethod: form.preferredPaymentMethod || null,
    };
    try {
      if (editId) {
        await apiVoid(`/api/customers/${editId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      } else {
        await apiJson<Customer>("/api/customers", {
          method: "POST",
          body: JSON.stringify(body),
        });
      }
      closeForm();
      await load();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Chyba při ukládání");
    }
  }

  async function onDelete(id: number) {
    if (!confirm("Opravdu smazat tohoto zákazníka?")) return;
    try {
      await apiVoid(`/api/customers/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chyba při mazání");
    }
  }

  if (formOpen) {
    return (
      <EditorFrame
        title={editId ? "Upravit zákazníka" : "Nový zákazník"}
        onBack={closeForm}
        onSave={() => {
          const formEl = document.getElementById("customer-form") as HTMLFormElement | null;
          formEl?.requestSubmit();
        }}
      >
        {status && <StatusBanner message={status} />}
        <form id="customer-form" onSubmit={(e) => void onSave(e)} className="max-w-3xl space-y-8">
          <FormSection title="Zákazník">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Název
                <input className={inputClass} value={form.name ?? ""} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              </label>
              <label className={labelClass}>
                IČ
                <input className={inputClass} value={form.companyId ?? ""} onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))} />
              </label>
              <label className={labelClass}>
                DIČ
                <input className={inputClass} value={form.vatId ?? ""} onChange={(e) => setForm((f) => ({ ...f, vatId: e.target.value }))} />
              </label>
            </div>
          </FormSection>
          <FormSection title="Adresa a kontakt">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={`${labelClass} sm:col-span-2`}>
                Ulice
                <input className={inputClass} value={form.street ?? ""} onChange={(e) => setForm((f) => ({ ...f, street: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Město
                <input className={inputClass} value={form.city ?? ""} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
              </label>
              <label className={labelClass}>
                PSČ
                <input className={inputClass} value={form.zip ?? ""} onChange={(e) => setForm((f) => ({ ...f, zip: e.target.value }))} />
              </label>
              <label className={labelClass}>
                E-mail
                <input className={inputClass} value={form.email ?? ""} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
              </label>
              <label className={labelClass}>
                Telefon
                <input className={inputClass} value={form.phone ?? ""} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
              </label>
            </div>
          </FormSection>
          <FormSection title="Fakturace">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Splatnost (dny)
                <input
                  type="number"
                  min={1}
                  className={inputClass}
                  value={form.invoiceDueDays ?? ""}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      invoiceDueDays: e.target.value ? parseInt(e.target.value, 10) : null,
                    }))
                  }
                />
              </label>
              <label className={labelClass}>
                Platba
                <input
                  className={inputClass}
                  value={form.preferredPaymentMethod ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, preferredPaymentMethod: e.target.value }))}
                />
              </label>
            </div>
          </FormSection>
        </form>
      </EditorFrame>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Zákazníci" description={`${items.length} v evidenci`}>
        <button type="button" onClick={openNew} className={btnPrimary}>
          + Nový zákazník
        </button>
      </PageHeader>

      {error && !formOpen && <StatusBanner message={error} variant="error" />}

      {loading ? (
        <p className="text-sm text-muted">Načítám…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted">
          Zatím žádní zákazníci.{" "}
          <button type="button" className="text-accent hover:underline" onClick={openNew}>
            Přidat prvního
          </button>
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => (
            <article key={c.id} className={`${cardClass} p-3`}>
              <div className="font-medium text-ink">{c.name}</div>
              <div className="mt-1 text-xs text-muted">{c.city || "Bez města"}{c.companyId ? ` · IČ ${c.companyId}` : ""}</div>
              {c.email && <div className="mt-1 truncate text-xs text-muted">{c.email}</div>}
              <div className="mt-3 flex gap-3">
                <button type="button" className={linkAction} onClick={() => openEdit(c)}>
                  Upravit
                </button>
                <button type="button" className={linkDanger} onClick={() => void onDelete(c.id)}>
                  Smazat
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  );
}
