"use client";

import { useTheme } from "@/components/ThemeProvider";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`rounded-lg border border-line bg-paper px-2.5 py-1.5 text-sm text-ink transition-colors duration-150 hover:bg-wash ${className ?? ""}`}
      aria-label={theme === "dark" ? "Světlý režim" : "Tmavý režim"}
      title={theme === "dark" ? "Světlý režim" : "Tmavý režim"}
    >
      {theme === "dark" ? "☀" : "☾"}
    </button>
  );
}
