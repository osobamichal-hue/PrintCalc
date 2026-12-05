"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

const groups = [
  {
    title: "Práce",
    items: [
      { href: "/", label: "Přehled" },
      { href: "/calculations", label: "Kalkulace" },
      { href: "/quotes", label: "Nabídky" },
      { href: "/orders", label: "Zakázky" },
      { href: "/invoices", label: "Faktury" },
    ],
  },
  {
    title: "Dílna",
    items: [
      { href: "/filaments", label: "Sklad" },
      { href: "/models", label: "Modely" },
    ],
  },
  {
    title: "Evidence",
    items: [
      { href: "/customers", label: "Zákazníci" },
      { href: "/printers", label: "Tiskárny" },
    ],
  },
  {
    title: "Systém",
    items: [{ href: "/settings", label: "Nastavení" }],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-widest text-muted">
            {group.title}
          </p>
          <div className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center rounded-lg border-l-[3px] px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                    active
                      ? "border-accent bg-accent/10 text-ink"
                      : "border-transparent text-muted hover:bg-[var(--row-hover)] hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-paper px-4 py-3 md:hidden">
        <Link href="/" className="font-semibold tracking-tight text-ink" onClick={() => setMobileOpen(false)}>
          PrintCalc
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-wash"
            aria-expanded={mobileOpen}
            aria-label="Menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? "Zavřít" : "Menu"}
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-zinc-900/40 dark:bg-black/60 md:hidden" aria-hidden onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 transform border-r border-line bg-paper transition-transform duration-150 ease-out md:static md:z-0 md:flex md:w-60 md:translate-x-0 md:flex-col ${
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex h-full flex-col p-4 pt-16 md:pt-4">
          <div className="mb-6 hidden items-center justify-between gap-2 md:flex">
            <Link href="/" className="min-w-0" onClick={() => setMobileOpen(false)}>
              <div className="text-lg font-bold tracking-tight text-ink">PrintCalc</div>
              <div className="text-xs text-muted">Kalkulace a doklady</div>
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

      <main className="min-w-0 flex-1 bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
