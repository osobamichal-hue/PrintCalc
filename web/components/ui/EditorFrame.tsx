import { btnPrimary } from "@/lib/ui";

export function EditorFrame({
  title,
  onBack,
  backLabel = "Zpět na seznam",
  onSave,
  saveLabel = "Uložit",
  extra,
  children,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  onSave?: () => void;
  saveLabel?: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button type="button" onClick={onBack} className="text-sm text-accent hover:underline">
            ← {backLabel}
          </button>
          <h1 className="font-display mt-1 text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          {onSave && (
            <button type="button" onClick={onSave} className={btnPrimary}>
              {saveLabel}
            </button>
          )}
        </div>
      </div>
      {children}
    </div>
  );
}

export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted">{title}</h2>
      {children}
    </section>
  );
}
