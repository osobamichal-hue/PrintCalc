"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { apiJson } from "@/lib/api";

const primary = [
  { href: "/", label: "Přehled" },
  { href: "/orders", label: "Zakázky", badge: "orders" as const },
  { href: "/calculations", label: "Kalkulace" },
  { href: "/quotes", label: "Nabídky" },
  { href: "/invoices", label: "Faktury" },
  { href: "/filaments", label: "Sklad", badge: "stock" as const },
  { href: "/printers", label: "Tiskárny" },
  { href: "/settings", label: "Nastavení" },
];

const secondary = [
  { href: "/customers", label: "Zákazníci" },
  { href: "/models", label: "Modely" },
  { href: "/statistics", label: "Statistiky" },
];

const mobile = [
  { href: "/", label: "Přehled" },
  { href: "/orders", label: "Zakázky" },
  { href: "/calculations", label: "Kalkulace" },
  { href: "/filaments", label: "Sklad" },
  { href: "/printers", label: "Tiskárny" },
];

const openOrder = new Set(["Draft", "Confirmed", "InProduction"]);

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState<{ orders: number; stock: number }>({ orders: 0, stock: 0 });

  useEffect(() => {
    let cancel = false;
    void Promise.all([
      apiJson<{ status: string }[]>("/api/orders"),
      apiJson<{ kind: string }[]>("/api/stock/alerts"),
    ])
      .then(([orders, alerts]) => {
        if (cancel) return;
        setBadges({
          orders: orders.filter((row) => openOrder.has(row.status)).length,
          stock: alerts.filter((row) => row.kind === "LowStock").length,
        });
      })
      .catch(() => {
        if (!cancel) setBadges({ orders: 0, stock: 0 });
      });
    return () => {
      cancel = true;
    };
  }, [pathname]);

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        {primary.map((item) => {
          const active = isActive(pathname, item.href);
          const count = item.badge === "orders" ? badges.orders : item.badge === "stock" ? badges.stock : 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={`flex h-11 items-center justify-between rounded-xl px-3 text-sm font-medium transition-colors duration-150 ${
                active ? "bg-wash text-accent-text" : "text-muted hover:bg-[var(--row-hover)] hover:text-ink"
              }`}
            >
              <span>{item.label}</span>
              {count > 0 && (
                <span className="rounded-full bg-paper px-2 py-0.5 text-xs tabular-nums text-accent-text ring-1 ring-line">
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      <div>
        <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted">Evidence</p>
        <div className="flex flex-col gap-0.5">
          {secondary.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors duration-150 ${
                  active ? "bg-wash text-accent-text" : "text-muted hover:bg-[var(--row-hover)] hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-paper px-4 py-3 md:hidden">
        <Link href="/" className="font-display font-semibold tracking-tight text-ink" onClick={() => setMobileOpen(false)}>
          PrintCalc
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-xl border border-line px-3 text-sm text-ink hover:bg-wash"
            aria-expanded={mobileOpen}
            aria-label="Menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? "Zavřít" : "Menu"}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-ink/40 md:hidden" aria-hidden onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 transform border-r border-line bg-paper transition-transform duration-150 ease-out md:static md:z-0 md:flex md:w-60 md:translate-x-0 md:flex-col ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex h-full flex-col p-4 pt-16 md:pt-4">
          <div className="mb-6 hidden items-center justify-between gap-2 md:flex">
            <Link href="/" className="min-w-0" onClick={() => setMobileOpen(false)}>
              <div className="font-display text-lg font-bold tracking-tight text-ink">PrintCalc</div>
              <div className="text-xs text-muted">Dílna 3D tisku</div>
            </Link>
            <ThemeToggle className="shrink-0" />
          </div>

          <NavLinks onNavigate={() => setMobileOpen(false)} />

          <div className="mt-auto border-t border-line pt-4">
            <Link href="/about" onClick={() => setMobileOpen(false)} className="text-xs text-muted hover:text-ink">
              O aplikaci
            </Link>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 bg-page pb-24 md:pb-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-[60px] grid-cols-5 border-t border-line bg-paper md:hidden">
        {mobile.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-center px-1 text-center text-[11px] font-medium ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
