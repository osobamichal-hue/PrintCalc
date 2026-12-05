"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiJson } from "@/lib/api";
import { czechDocumentLabel } from "@/lib/documents";

type Item = { id: number; label: string };

type Links = {
  calculations: Item[];
  quotes: Item[];
  orders: Item[];
  invoices: Item[];
};

const groups = [
  { key: "calculations", title: "Kalkulace", href: (id: number) => `/calculations?open=${id}` },
  { key: "quotes", title: "Nabídky", href: (id: number) => `/quotes/${id}` },
  { key: "orders", title: "Zakázky", href: (id: number) => `/orders/${id}` },
  { key: "invoices", title: "Faktury", href: (id: number) => `/invoices/${id}` },
] as const;

export function DocumentChain({
  kind,
  id,
}: {
  kind: "calculation" | "quote" | "order" | "invoice";
  id: number | null;
}) {
  const [links, setLinks] = useState<Links | null>(null);

  useEffect(() => {
    if (!id) {
      setLinks(null);
      return;
    }
    let cancel = false;
    void apiJson<Links>(`/api/document-links?kind=${kind}&id=${id}`)
      .then((data) => {
        if (!cancel) setLinks(data);
      })
      .catch(() => {
        if (!cancel) setLinks(null);
      });
    return () => {
      cancel = true;
    };
  }, [kind, id]);

  if (!id || !links) return null;
  const visible = groups.filter((group) => links[group.key].length > 0);
  if (visible.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-lg border border-line bg-wash px-3 py-2 text-xs">
      {visible.map((group) => (
        <div key={group.key} className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium uppercase tracking-wide text-muted">{group.title}</span>
          {links[group.key].map((item) => (
            <Link
              key={item.id}
              href={group.href(item.id)}
              className="rounded-full bg-paper px-2 py-0.5 text-ink ring-1 ring-line hover:ring-accent"
            >
              {czechDocumentLabel(item.label?.trim() || "") || `#${item.id}`}
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}
