"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  ArrowSquareOut,
  Check,
  X,
  FilePlus,
} from "@phosphor-icons/react";
import { Deck, PresentationTheme } from "@/types/presentation";
import {
  createSampleDeck,
  deleteDeck,
  duplicateDeck,
  listCustomStyles,
  listDecks,
  renameDeck,
  saveDeck,
} from "@/lib/storage/db";
import { resolveTheme } from "@/lib/themes/presets";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";
import { formatRelativeDate } from "@/lib/utils";
import { downloadDeckExport } from "@/lib/export/client-download";

function pluralizeProjects(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} проект`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} проекта`;
  }
  return `${count} проектов`;
}

export function DashboardClient() {
  const router = useRouter();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [customStyles, setCustomStyles] = useState<PresentationTheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"updated" | "title">("updated");

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    const [loadedDecks, loadedStyles] = await Promise.all([
      listDecks(),
      listCustomStyles(),
    ]);
    setDecks(loadedDecks);
    setCustomStyles(loadedStyles);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([listDecks(), listCustomStyles()]).then(
      ([loadedDecks, loadedStyles]) => {
        if (!active) return;
        setDecks(loadedDecks);
        setCustomStyles(loadedStyles);
        setLoading(false);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const filteredDecks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? decks.filter((d) => d.title.toLowerCase().includes(q))
      : [...decks];

    if (sortBy === "title") {
      list.sort((a, b) => a.title.localeCompare(b.title, "ru"));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    }
    return list;
  }, [decks, search, sortBy]);

  const handleOpenSample = async () => {
    const sample = createSampleDeck();
    await saveDeck(sample);
    await refreshAll();
    router.push(`/editor/${sample.id}`);
  };

  const handleStartRename = (deck: Deck) => {
    setRenamingId(deck.id);
    setRenameValue(deck.title);
  };

  const handleCommitRename = async (id: string) => {
    await renameDeck(id, renameValue);
    setRenamingId(null);
    await refreshAll();
  };

  const handleDuplicate = async (id: string) => {
    await duplicateDeck(id);
    await refreshAll();
  };

  const handleDelete = async (id: string) => {
    await deleteDeck(id);
    setConfirmDeleteId(null);
    await refreshAll();
  };

  const handleCardExport = async (
    deck: Deck,
    theme: PresentationTheme,
    format: "pdf" | "pptx"
  ) => {
    const key = `${deck.id}-${format}`;
    setExportingKey(key);
    setExportError(null);
    try {
      await downloadDeckExport(deck, format, theme);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Ошибка экспорта файла"
      );
    } finally {
      setExportingKey(null);
    }
  };

  const deckPendingDelete = decks.find((d) => d.id === confirmDeleteId);

  return (
    <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 py-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[var(--border-hairline)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            Презентации
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            {loading
              ? "Загружаю локальные проекты…"
              : `${pluralizeProjects(decks.length)} в локальном хранилище`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <MagnifyingGlass
              size={15}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)]"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по названию"
              aria-label="Поиск презентаций"
              className="w-full h-9 pl-8 pr-3 rounded-[4px] border border-[var(--border-hairline)] bg-white text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <select
            aria-label="Сортировка проектов"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "updated" | "title")}
            className="h-9 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-white text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="updated">Сначала недавние</option>
            <option value="title">По алфавиту</option>
          </select>

          <Link
            href="/create"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors"
          >
            <Plus size={16} weight="bold" />
            <span>Создать</span>
          </Link>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="mt-4 p-3 rounded-[4px] bg-red-50 border border-red-200 text-xs text-[var(--danger)]"
        >
          {exportError}
        </div>
      )}

      {!loading && decks.length === 0 && (
        <section className="mt-10 bg-white border border-[var(--border-hairline)] rounded-[6px] p-8 sm:p-10 max-w-2xl">
          <h2 className="text-lg font-semibold text-[var(--ink-primary)]">
            Пока нет сохранённых презентаций
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] mt-2 leading-relaxed">
            Создайте презентацию по теме, исходному тексту или файлу (DOCX, PDF,
            PPTX), либо откройте готовый пример из 6 слайдов для знакомства с
            редактором и стилями.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/create"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors"
            >
              <Plus size={16} weight="bold" />
              <span>Создать презентацию</span>
            </Link>
            <button
              type="button"
              onClick={handleOpenSample}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-[4px] border border-[var(--border-hairline)] bg-white hover:bg-[var(--surface-canvas)] text-[var(--ink-primary)] text-sm font-medium transition-colors cursor-pointer"
            >
              <FilePlus size={16} />
              <span>Открыть пример</span>
            </button>
          </div>
        </section>
      )}

      {!loading && decks.length > 0 && filteredDecks.length === 0 && (
        <div className="mt-8 bg-white border border-[var(--border-hairline)] rounded-[6px] p-6 text-sm text-[var(--ink-secondary)]">
          По запросу «{search}» презентаций не найдено.
        </div>
      )}

      {filteredDecks.length > 0 && (
        <section
          aria-label="Список презентаций"
          className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {filteredDecks.map((deck) => {
            const theme = resolveTheme(
              deck.themeId,
              customStyles,
              deck.customTheme
            );
            const firstSlide = deck.slides[0];
            const isRenaming = renamingId === deck.id;

            return (
              <article
                key={deck.id}
                className="bg-white border border-[var(--border-hairline)] rounded-[6px] overflow-hidden flex flex-col hover:border-[#B6BCC4] transition-colors"
              >
                <Link
                  href={`/editor/${deck.id}`}
                  className="block border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  aria-label={`Открыть презентацию ${deck.title}`}
                >
                  {firstSlide ? (
                    <ScaledSlideFrame
                      slide={firstSlide}
                      theme={theme}
                      slideIndex={0}
                      totalSlides={deck.slides.length}
                    />
                  ) : (
                    <div className="aspect-[16/9] flex items-center justify-center text-xs text-[var(--ink-secondary)]">
                      Пустая презентация
                    </div>
                  )}
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleCommitRename(deck.id);
                            if (e.key === "Escape") setRenamingId(null);
                          }}
                          autoFocus
                          aria-label="Новое название презентации"
                          className="flex-1 h-8 px-2 rounded-[4px] border border-[var(--accent)] text-sm text-[var(--ink-primary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleCommitRename(deck.id)}
                          aria-label="Сохранить название"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] bg-[var(--accent)] text-white cursor-pointer"
                        >
                          <Check size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRenamingId(null)}
                          aria-label="Отменить переименование"
                          className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    ) : (
                      <Link
                        href={`/editor/${deck.id}`}
                        className="font-semibold text-[15px] text-[var(--ink-primary)] hover:text-[var(--accent)] transition-colors line-clamp-1"
                      >
                        {deck.title}
                      </Link>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)]">
                      <span className="font-mono tabular-nums">
                        {deck.slides.length} сл.
                      </span>
                      <span>{theme.name}</span>
                      <span>{formatRelativeDate(deck.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--surface-subtle)] flex items-center justify-between gap-2">
                    <Link
                      href={`/editor/${deck.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <ArrowSquareOut size={14} />
                      <span>Открыть</span>
                    </Link>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={exportingKey === `${deck.id}-pdf`}
                        onClick={() => handleCardExport(deck, theme, "pdf")}
                        title="Экспорт в векторный PDF"
                        className="h-7 px-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[10px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] disabled:opacity-50 cursor-pointer"
                      >
                        {exportingKey === `${deck.id}-pdf` ? "…" : "PDF"}
                      </button>
                      <button
                        type="button"
                        disabled={exportingKey === `${deck.id}-pptx`}
                        onClick={() => handleCardExport(deck, theme, "pptx")}
                        title="Экспорт в редактируемый PPTX"
                        className="h-7 px-1.5 rounded-[4px] border border-[var(--border-hairline)] text-[10px] font-mono text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] disabled:opacity-50 cursor-pointer"
                      >
                        {exportingKey === `${deck.id}-pptx` ? "…" : "PPTX"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartRename(deck)}
                        title="Переименовать"
                        aria-label={`Переименовать ${deck.title}`}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] transition-colors cursor-pointer"
                      >
                        <PencilSimple size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(deck.id)}
                        title="Дублировать"
                        aria-label={`Дублировать ${deck.title}`}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] transition-colors cursor-pointer"
                      >
                        <Copy size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(deck.id)}
                        title="Удалить"
                        aria-label={`Удалить ${deck.title}`}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-[4px] text-[var(--ink-secondary)] hover:text-[var(--danger)] hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <Trash size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {deckPendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Подтверждение удаления"
          className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] max-w-md w-full p-5 shadow-lg">
            <h3 className="text-base font-semibold text-[var(--ink-primary)]">
              Удалить презентацию?
            </h3>
            <p className="text-sm text-[var(--ink-secondary)] mt-2">
              Проект «{deckPendingDelete.title}» будет удалён из локального
              хранилища браузера без возможности восстановления.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="h-9 px-3.5 rounded-[4px] border border-[var(--border-hairline)] bg-white text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={() => handleDelete(deckPendingDelete.id)}
                className="h-9 px-3.5 rounded-[4px] bg-[var(--danger)] hover:opacity-90 text-white text-sm font-medium cursor-pointer"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
