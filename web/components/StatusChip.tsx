import { statusChipClass } from "@/lib/status";

export function StatusChip({ status, label }: { status: string; label: string }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusChipClass(status)}`}>
      {label}
    </span>
  );
}
