"use client";

import React, { useEffect } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { MAX_SLIDES, PresentationTheme, Slide } from "@/types/presentation";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";
import { cn } from "@/lib/utils";

interface SlideFilmstripProps {
  slides: Slide[];
  theme: PresentationTheme;
  activeIndex: number;
  onSelectSlide: (idx: number) => void;
  onAddSlide: () => void;
  onDuplicateSlide: (idx: number) => void;
  onDeleteSlide: (idx: number) => void;
  onMoveSlide: (idx: number, direction: -1 | 1) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function SlideFilmstrip({
  slides,
  theme,
  activeIndex,
  onSelectSlide,
  onAddSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
  mobileOpen,
  onCloseMobile,
}: SlideFilmstripProps) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const content = (
    <div className="flex flex-col h-full bg-[#E8EAE5] border-r border-[var(--border-hairline)]">
      <div className="p-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-white">
        <span className="text-xs font-semibold text-[var(--ink-primary)] font-mono tabular-nums">
          Слайды ({slides.length}/{MAX_SLIDES})
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onAddSlide}
            disabled={slides.length >= MAX_SLIDES}
            className="h-7 px-2 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} weight="bold" />
            <span>Слайд</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Закрыть панель слайдов"
            className="lg:hidden h-7 w-7 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
        {slides.map((sl, idx) => {
          const active = idx === activeIndex;
          return (
            <div
              key={sl.id}
              className={cn(
                "group rounded-[4px] border bg-white p-1.5 transition-colors",
                active
                  ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
                  : "border-[var(--border-hairline)] hover:border-[#B6BCC4]"
              )}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectSlide(idx);
                  onCloseMobile();
                }}
                className="w-full text-left cursor-pointer focus:outline-none"
              >
                <div className="border border-[var(--border-hairline)] rounded-[2px] overflow-hidden">
                  <ScaledSlideFrame
                    slide={sl}
                    theme={theme}
                    slideIndex={idx}
                    totalSlides={slides.length}
                  />
                </div>
              </button>

              <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px]">
                <span className="font-mono tabular-nums text-[var(--ink-secondary)] truncate">
                  {String(idx + 1).padStart(2, "0")} · {sl.title}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onMoveSlide(idx, -1)}
                    disabled={idx === 0}
                    title="Выше"
                    aria-label={`Переместить слайд ${idx + 1} выше`}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveSlide(idx, 1)}
                    disabled={idx === slides.length - 1}
                    title="Ниже"
                    aria-label={`Переместить слайд ${idx + 1} ниже`}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateSlide(idx)}
                    disabled={slides.length >= MAX_SLIDES}
                    title="Дублировать слайд"
                    aria-label={`Дублировать слайд ${idx + 1}`}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] disabled:opacity-30 cursor-pointer"
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSlide(idx)}
                    disabled={slides.length <= 1}
                    title="Удалить слайд"
                    aria-label={`Удалить слайд ${idx + 1}`}
                    className="p-1 text-[var(--ink-secondary)] hover:text-[var(--danger)] disabled:opacity-30 cursor-pointer"
                  >
                    <Trash size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-56 shrink-0 h-full">
        {content}
      </aside>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="w-64 max-w-[85vw] h-full shadow-xl">{content}</div>
          <div
            className="flex-1 bg-black/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
        </div>
      )}
    </>
  );
}
