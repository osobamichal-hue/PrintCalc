"use client";

import { PageHeader } from "@/components/ui/PageHeader";
import { PurchaseInvoiceList } from "@/components/PurchaseInvoiceList";

export default function PurchaseInvoicesPage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Přijaté faktury"
        description="Import, párování na filamenty a příjem na sklad. Stejný seznam je i na záložce Skladu."
      />
      <PurchaseInvoiceList />
    </div>
  );
}
