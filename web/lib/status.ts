export const QUOTE_STATUS: Record<string, string> = {
  Draft: "Koncept",
  Sent: "Odesláno",
  Accepted: "Přijato",
  Rejected: "Zamítnuto",
};

export const ORDER_STATUS: Record<string, string> = {
  Draft: "Koncept",
  Confirmed: "Potvrzeno",
  InProduction: "Ve výrobě",
  Completed: "Hotovo",
  Cancelled: "Zrušeno",
};

export const INVOICE_STATUS: Record<string, string> = {
  Draft: "Koncept",
  Issued: "Vystaveno",
  Paid: "Uhrazeno",
  Overdue: "Po splatnosti",
  Cancelled: "Zrušeno",
};

export function isFinishedDocument(kind: "quote" | "order" | "invoice", status: string) {
  if (kind === "quote") return status === "Sent" || status === "Accepted" || status === "Rejected";
  if (kind === "order") return status === "Completed" || status === "Cancelled";
  return status === "Issued" || status === "Paid" || status === "Overdue" || status === "Cancelled";
}

export function statusChipClass(status: string) {
  if (status === "Paid" || status === "Accepted" || status === "Completed") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300";
  }
  if (status === "Rejected" || status === "Cancelled") {
    return "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300";
  }
  if (status === "Overdue") {
    return "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200";
  }
  if (status === "Sent" || status === "Issued" || status === "InProduction" || status === "Confirmed") {
    return "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200";
  }
  return "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
}
