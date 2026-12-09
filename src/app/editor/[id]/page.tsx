"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react";
import { Deck, PresentationTheme } from "@/types/presentation";
import { getDeck, listCustomStyles } from "@/lib/storage/db";
import { resolveTheme } from "@/lib/themes/presets";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";
import { TopNav } from "@/components/layout/TopNav";
import { cn } from "@/lib/utils";

export default function DeckViewerPlaceholderPage() {
  const params = useParams<{ id: string }>();
  const deckId = params?.id ?? "";
  const [deck, setDeck] = useState<Deck | null>(null);
  const [customStyles, setCustomStyles] = useState<PresentationTheme[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!deckId) return;
    Promise.all([getDeck(deckId), listCustomStyles()]).then(
      ([foundDeck, styles]) => {
        setDeck(foundDeck);
        setCustomStyles(styles);
        setLoaded(true);
      }
    );
  }, [deckId]);

  if (!loaded) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopNav />
        <main className="p-8 text-sm text-[var(--ink-secondary)]">
          Загрузка презентации…
        </main>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopNav />
        <main className="mx-auto max-w-xl w-full p-8">
          <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] p-6">
            <h1 className="text-lg font-semibold text-[var(--ink-primary)]">
              Презентация не найдена
            </h1>
            <Link
              href="/"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)] hover:underline"
            >
              <ArrowLeft size={15} />
              <span>Вернуться к проектам</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const theme = resolveTheme(deck.themeId, customStyles, deck.customTheme);
  const activeSlide = deck.slides[activeIndex] ?? deck.slides[0];

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 py-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[var(--border-hairline)] rounded-[6px] px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              <ArrowLeft size={16} />
              <span>Проекты</span>
            </Link>
            <span className="text-[var(--border-hairline)]">/</span>
            <h1 className="text-base font-semibold text-[var(--ink-primary)]">
              {deck.title}
            </h1>
          </div>
          <span className="text-xs text-[var(--ink-secondary)]">
            Режим просмотра (полный редактор появится на Этапе 4)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <aside className="lg:col-span-3 space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
            {deck.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "w-full text-left rounded-[4px] overflow-hidden border bg-white transition-colors cursor-pointer",
                  idx === activeIndex
                    ? "border-[var(--accent)] ring-2 ring-[var(--accent)]"
                    : "border-[var(--border-hairline)] hover:border-[#B6BCC4]"
                )}
              >
                <ScaledSlideFrame
                  slide={s}
                  theme={theme}
                  slideIndex={idx}
                  totalSlides={deck.slides.length}
                />
              </button>
            ))}
          </aside>

          <section className="lg:col-span-9 bg-white border border-[var(--border-hairline)] rounded-[6px] p-4">
            {activeSlide && (
              <div className="border border-[var(--border-hairline)] rounded-[4px] overflow-hidden">
                <ScaledSlideFrame
                  slide={activeSlide}
                  theme={theme}
                  slideIndex={activeIndex}
                  totalSlides={deck.slides.length}
                  interactiveCharts
                />
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
