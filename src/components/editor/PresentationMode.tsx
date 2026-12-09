"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Note, X } from "@phosphor-icons/react";
import { PresentationTheme, Slide } from "@/types/presentation";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";

interface PresentationModeProps {
  slides: Slide[];
  theme: PresentationTheme;
  initialIndex: number;
  onExit: () => void;
}

export function PresentationMode({
  slides,
  theme,
  initialIndex,
  onExit,
}: PresentationModeProps) {
  const [index, setIndex] = useState(initialIndex);
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
    return () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onExit();
      } else if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        setIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit, slides.length]);

  const current = slides[index] ?? slides[0];
  const progress = ((index + 1) / Math.max(1, slides.length)) * 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Полноэкранный режим презентации"
      className="fixed inset-0 z-50 bg-[#111315] text-white flex flex-col"
    >
      <div className="h-12 px-4 flex items-center justify-between border-b border-white/10">
        <span className="font-mono text-xs tabular-nums text-white/75">
          {String(index + 1).padStart(2, "0")} /{" "}
          {String(slides.length).padStart(2, "0")}
          {current ? ` — ${current.title}` : ""}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            className="h-8 px-2.5 rounded-[4px] border border-white/20 text-xs text-white/90 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Note size={14} />
            <span>Заметки</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Выйти из режима показа"
            className="h-8 px-3 rounded-[4px] bg-white/10 hover:bg-white/20 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X size={14} />
            <span>Выход (Esc)</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden relative">
        <div className="w-full max-w-[1120px] shadow-2xl">
          {current && (
            <ScaledSlideFrame
              slide={current}
              theme={theme}
              slideIndex={index}
              totalSlides={slides.length}
              interactiveCharts
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          aria-label="Предыдущий слайд"
          className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/45 hover:bg-black/70 disabled:opacity-20 flex items-center justify-center cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>

        <button
          type="button"
          onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
          disabled={index === slides.length - 1}
          aria-label="Следующий слайд"
          className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/45 hover:bg-black/70 disabled:opacity-20 flex items-center justify-center cursor-pointer"
        >
          <ArrowRight size={18} />
        </button>
      </div>

      {showNotes && (
        <div className="bg-[#1C1F24] border-t border-white/10 px-6 py-3 text-sm text-white/85 max-h-36 overflow-y-auto">
          {current?.notes ? (
            current.notes
          ) : (
            <span className="text-white/50">Для этого слайда заметок нет.</span>
          )}
        </div>
      )}

      <div className="h-1 bg-white/10">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-200"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
