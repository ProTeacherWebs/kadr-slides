"use client";

import React, { useEffect, useState } from "react";
import { Check, Warning, X } from "@phosphor-icons/react";
import { AiEditProposal, PresentationTheme } from "@/types/presentation";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";
import { cn } from "@/lib/utils";

interface AiDiffModalProps {
  proposal: AiEditProposal;
  theme: PresentationTheme;
  onConfirm: () => void;
  onReject: () => void;
}

export function AiDiffModal({
  proposal,
  theme,
  onConfirm,
  onReject,
}: AiDiffModalProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onReject();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onReject]);

  const affectedIds =
    proposal.affectedSlideIds.length > 0
      ? proposal.affectedSlideIds
      : proposal.afterSlides.map((s) => s.id);

  const activeId = affectedIds[selectedIdx] ?? affectedIds[0];
  const beforeSlide = proposal.beforeSlides.find((s) => s.id === activeId);
  const afterSlide =
    proposal.afterSlides.find((s) => s.id === activeId) ??
    proposal.afterSlides[proposal.afterSlides.length - 1];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Сравнение изменений До и После"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] w-full max-w-5xl max-h-[92vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[var(--ink-primary)]">
              Подтверждение AI-правок: «До / После»
            </h2>
            <p className="text-xs text-[var(--ink-secondary)] mt-1">
              {proposal.summary}
            </p>
          </div>
          <button
            type="button"
            onClick={onReject}
            aria-label="Закрыть сравнение"
            className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-2.5 bg-[var(--surface-canvas)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono bg-white border border-[var(--border-hairline)] px-2 py-0.5 rounded-[3px] text-[var(--ink-primary)]">
              {proposal.providerMeta.modelUsed}
            </span>
            {proposal.providerMeta.fallbackTriggered && (
              <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-[3px]">
                <Warning size={13} />
                Сработал fallback:{" "}
                {proposal.providerMeta.fallbackReason || "основной провайдер недоступен"}
              </span>
            )}
          </div>

          {affectedIds.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              {affectedIds.map((id, idx) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={cn(
                    "px-2 py-0.5 rounded-[3px] font-mono text-[11px] border cursor-pointer",
                    idx === selectedIdx
                      ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                      : "bg-white text-[var(--ink-secondary)] border-[var(--border-hairline)]"
                  )}
                >
                  Слайд {idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-5 bg-[var(--surface-canvas)]">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">
              До изменений
            </div>
            <div className="bg-white border border-[var(--border-hairline)] rounded-[4px] overflow-hidden">
              {beforeSlide ? (
                <ScaledSlideFrame slide={beforeSlide} theme={theme} />
              ) : (
                <div className="aspect-[16/9] flex items-center justify-center text-xs text-[var(--ink-secondary)]">
                  Новый слайд (ранее отсутствовал)
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[var(--accent)]">
              После изменений
            </div>
            <div className="bg-white border-2 border-[var(--accent)] rounded-[4px] overflow-hidden">
              {afterSlide ? (
                <ScaledSlideFrame slide={afterSlide} theme={theme} />
              ) : (
                <div className="aspect-[16/9] flex items-center justify-center text-xs text-[var(--ink-secondary)]">
                  Слайд удалён
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--ink-secondary)]">
            Все изменения будут записаны как один шаг истории (отменяются одним Undo).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReject}
              className="h-9 px-4 rounded-[4px] border border-[var(--border-hairline)] bg-white hover:bg-[var(--surface-canvas)] text-sm font-medium text-[var(--ink-primary)] cursor-pointer"
            >
              Отклонить
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="h-9 px-4 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check size={15} weight="bold" />
              <span>Применить правки</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
