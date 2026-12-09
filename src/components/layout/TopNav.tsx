"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Folders } from "@phosphor-icons/react";
import { ProviderSelector } from "@/components/ai/ProviderSelector";
import { cn } from "@/lib/utils";

export function TopNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-[var(--border-hairline)]">
      <div className="mx-auto max-w-[1360px] h-full px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-[var(--ink-primary)] hover:opacity-85 transition-opacity"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="2.5"
                y="4.5"
                width="15"
                height="11"
                rx="1.5"
                stroke="#16181A"
                strokeWidth="1.75"
              />
              <rect
                x="6.5"
                y="8.5"
                width="15"
                height="11"
                rx="1.5"
                fill="#FFFFFF"
                stroke="#1A56DB"
                strokeWidth="1.75"
              />
            </svg>
            <span className="font-bold tracking-tight text-base">Кадр</span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Основная навигация">
            <Link
              href="/"
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-sm font-medium transition-colors",
                pathname === "/"
                  ? "bg-[var(--surface-subtle)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)]"
              )}
            >
              <Folders size={16} weight="regular" />
              <span>Проекты</span>
            </Link>
            <Link
              href="/create"
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-sm font-medium transition-colors",
                pathname === "/create"
                  ? "bg-[var(--surface-subtle)] text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)]"
              )}
            >
              <span>Студия</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:block">
            <ProviderSelector />
          </div>
          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus size={16} weight="bold" />
            <span className="hidden sm:inline">Новая презентация</span>
            <span className="sm:hidden">Создать</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
