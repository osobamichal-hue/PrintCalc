"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { NavIcon } from "@/components/NavIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { apiJson } from "@/lib/api";

const primary = [
  { href: "/", label: "Přehled", icon: "home" },
  { href: "/orders", label: "Zakázky", icon: "orders", badge: "orders" as const },
  { href: "/calculations", label: "Kalkulace", icon: "calc" },
  { href: "/quotes", label: "Nabídky", icon: "quotes" },
  { href: "/invoices", label: "Faktury", icon: "invoices" },
  { href: "/filaments", label: "Sklad", icon: "stock", badge: "stock" as const },
  { href: "/printers", label: "Tiskárny", icon: "printers" },
  { href: "/settings", label: "Nastavení", icon: "settings" },
];

const secondary = [
  { href: "/customers", label: "Zákazníci", icon: "customers" },
  { href: "/models", label: "Modely", icon: "models" },
  { href: "/statistics", label: "Statistiky", icon: "stats" },
];

const mobile = [
  { href: "/", label: "Přehled", icon: "home" },
  { href: "/orders", label: "Zakázky", icon: "orders" },
  { href: "/calculations", label: "Kalkulace", icon: "calc" },
  { href: "/filaments", label: "Sklad", icon: "stock" },
  { href: "/printers", label: "Tiskárny", icon: "printers" },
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
              <span className="flex items-center gap-2">
                <NavIcon name={item.icon} />
                {item.label}
              </span>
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
                <span className="flex items-center gap-2">
                  <NavIcon name={item.icon} />
                  {item.label}
                </span>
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
            <Link href="/" className="flex min-w-0 items-center gap-2" onClick={() => setMobileOpen(false)}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink">
                <NavIcon name="models" />
              </span>
              <span className="min-w-0">
                <div className="font-display text-lg font-bold tracking-tight text-ink">PrintCalc</div>
                <div className="text-xs text-muted">Dílna 3D tisku</div>
              </span>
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
              className={`flex flex-col items-center justify-center gap-0.5 px-1 text-center text-[11px] font-medium ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
