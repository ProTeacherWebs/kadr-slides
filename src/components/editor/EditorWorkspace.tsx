"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react";
import {
  AiEditProposal,
  AiEditScope,
  AiProviderId,
  ChartElement,
  Deck,
  DiagramElement,
  ImageElement,
  MAX_SLIDES,
  PresentationTheme,
  ProviderTelemetry,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  ShapeElement,
  Slide,
  SlideElement,
  SlideLayoutId,
  TableElement,
  TextElement,
} from "@/types/presentation";
import {
  deleteCustomStyle,
  getDeck,
  getSettings,
  listCustomStyles,
  saveCustomStyle,
  saveDeck,
} from "@/lib/storage/db";
import { applyThemeToDeck, resolveTheme } from "@/lib/themes/presets";
import { createBlankSlide, reflowSlideToLayout } from "@/lib/layout/layouts";
import { buildLocalCustomStyle } from "@/lib/layout/local-draft-builder";
import {
  canRedo,
  canUndo,
  commitHistory,
  createInitialHistory,
  HistoryState,
  initHistory,
  redoHistory,
  undoHistory,
  updatePresentOnly,
} from "@/lib/editor/history";
import { clamp, createId } from "@/lib/utils";
import { downloadDeckExport } from "@/lib/export/client-download";
import { EditorToolbar, InsertElementType } from "./EditorToolbar";
import { SlideFilmstrip } from "./SlideFilmstrip";
import { SlideCanvas } from "./SlideCanvas";
import { EditorInspector } from "./EditorInspector";
import { AiDiffModal } from "./AiDiffModal";
import { PresentationMode } from "./PresentationMode";

interface EditorWorkspaceProps {
  deckId: string;
}

export function EditorWorkspace({ deckId }: EditorWorkspaceProps) {
  const [history, setHistory] = useState<HistoryState>(() =>
    createInitialHistory()
  );
  const [customStyles, setCustomStyles] = useState<PresentationTheme[]>([]);
  const [provider, setProvider] = useState<AiProviderId>("auto");
  const [loaded, setLoaded] = useState(false);

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    null
  );
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [toast, setToast] = useState<string | null>(null);

  const [aiRunning, setAiRunning] = useState(false);
  const [pendingProposal, setPendingProposal] = useState<AiEditProposal | null>(
    null
  );
  const [presenting, setPresenting] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<"pdf" | "pptx" | null>(
    null
  );

  const [filmstripOpen, setFilmstripOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getDeck(deckId), listCustomStyles(), getSettings()]).then(
      ([foundDeck, styles, settings]) => {
        if (!active) return;
        if (foundDeck) {
          setHistory(initHistory(foundDeck));
        }
        setCustomStyles(styles);
        setProvider(settings.preferredProvider);
        setLoaded(true);
      }
    );
    return () => {
      active = false;
    };
  }, [deckId]);

  const deck = history.present;

  const scheduleAutosave = useCallback((nextDeck: Deck) => {
    setSaveStatus("saving");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      await saveDeck(nextDeck);
      setSaveStatus("saved");
    }, 260);
  }, []);

  const commitDeck = useCallback(
    (nextDeck: Deck) => {
      setHistory((prev) => commitHistory(prev, nextDeck));
      scheduleAutosave(nextDeck);
    },
    [scheduleAutosave]
  );

  const liveUpdateDeck = useCallback((nextDeck: Deck) => {
    setHistory((prev) => updatePresentOnly(prev, nextDeck));
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      const next = undoHistory(prev);
      if (next.present) {
        scheduleAutosave(next.present);
      }
      return next;
    });
  }, [scheduleAutosave]);

  const handleRedo = useCallback(() => {
    setHistory((prev) => {
      const next = redoHistory(prev);
      if (next.present) {
        scheduleAutosave(next.present);
      }
      return next;
    });
  }, [scheduleAutosave]);

  const activeTheme = useMemo(() => {
    if (!deck) return resolveTheme("editorial");
    return resolveTheme(deck.themeId, customStyles, deck.customTheme);
  }, [deck, customStyles]);

  const safeSlideIndex = deck
    ? clamp(activeSlideIndex, 0, Math.max(0, deck.slides.length - 1))
    : 0;
  const activeSlide = deck?.slides[safeSlideIndex] ?? null;

  const selectedElement = useMemo(() => {
    if (!activeSlide || !selectedElementId) return null;
    return activeSlide.elements.find((e) => e.id === selectedElementId) ?? null;
  }, [activeSlide, selectedElementId]);

  const patchActiveSlide = useCallback(
    (updater: (slide: Slide) => Slide, commit = true) => {
      if (!deck || !activeSlide) return;
      const nextDeck: Deck = {
        ...deck,
        slides: deck.slides.map((s, idx) =>
          idx === safeSlideIndex ? updater(s) : s
        ),
      };
      if (commit) commitDeck(nextDeck);
      else liveUpdateDeck(nextDeck);
    },
    [deck, activeSlide, safeSlideIndex, commitDeck, liveUpdateDeck]
  );

  const handleUpdateElementLive = useCallback(
    (elementId: string, patch: Partial<SlideElement>) => {
      patchActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((el) =>
            el.id === elementId ? ({ ...el, ...patch } as SlideElement) : el
          ),
        }),
        false
      );
    },
    [patchActiveSlide]
  );

  const handleCommitElementChange = useCallback(
    (elementId: string, patch: Partial<SlideElement>) => {
      patchActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((el) =>
            el.id === elementId ? ({ ...el, ...patch } as SlideElement) : el
          ),
        }),
        true
      );
    },
    [patchActiveSlide]
  );

  const handleCommitWholeElement = useCallback(
    (element: SlideElement) => {
      patchActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.map((el) =>
            el.id === element.id ? element : el
          ),
        }),
        true
      );
    },
    [patchActiveSlide]
  );

  const handleDeleteElement = useCallback(
    (elementId: string) => {
      patchActiveSlide(
        (s) => ({
          ...s,
          elements: s.elements.filter((el) => el.id !== elementId),
        }),
        true
      );
      if (selectedElementId === elementId) {
        setSelectedElementId(null);
      }
    },
    [patchActiveSlide, selectedElementId]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (presenting || pendingProposal) return;

      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (isInput) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        if (isInput) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isInput) return;

      if ((e.key === "Delete" || e.key === "Backspace") && selectedElementId) {
        e.preventDefault();
        handleDeleteElement(selectedElementId);
        return;
      }

      if (
        selectedElement &&
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx =
          e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        handleCommitElementChange(selectedElement.id, {
          x: clamp(selectedElement.x + dx, 0, SLIDE_WIDTH - selectedElement.w),
          y: clamp(selectedElement.y + dy, 0, SLIDE_HEIGHT - selectedElement.h),
        });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    presenting,
    pendingProposal,
    selectedElementId,
    selectedElement,
    handleUndo,
    handleRedo,
    handleDeleteElement,
    handleCommitElementChange,
  ]);

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-[var(--ink-secondary)]">
        Открытие презентации…
      </div>
    );
  }

  if (!deck || !activeSlide) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] p-6 max-w-md w-full">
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
      </div>
    );
  }

  const handleInsertElement = (kind: InsertElementType) => {
    const id = createId("el");
    let newEl: SlideElement;

    switch (kind) {
      case "text":
        newEl = {
          id,
          type: "text",
          role: "body",
          x: 120,
          y: 160,
          w: 420,
          h: 110,
          text: "Новый текстовый блок. Двойной клик для редактирования.",
          fontFamily: activeTheme.typography.bodyFont,
          fontSize: 18,
          fontWeight: 400,
          color: activeTheme.palette.ink,
          align: "left",
          lineHeight: 1.4,
          padding: 10,
        } satisfies TextElement;
        break;
      case "shape":
        newEl = {
          id,
          type: "shape",
          shapeType: "roundRect",
          x: 240,
          y: 170,
          w: 220,
          h: 120,
          fill: activeTheme.palette.accentSoft,
          stroke: activeTheme.palette.accent,
          strokeWidth: 2,
          borderRadius: activeTheme.geometry.cardRadius,
        } satisfies ShapeElement;
        break;
      case "table":
        newEl = {
          id,
          type: "table",
          x: 100,
          y: 150,
          w: 620,
          h: 200,
          headers: ["Показатель", "Значение", "Комментарий"],
          rows: [
            ["Параметр 1", "42%", "Базовый уровень"],
            ["Параметр 2", "78%", "Целевой ориентир"],
          ],
          headerBg: activeTheme.palette.accent,
          headerColor: "#FFFFFF",
          cellBg: activeTheme.palette.surface,
          altRowBg: activeTheme.palette.surfaceAlt,
          textColor: activeTheme.palette.ink,
          borderColor: activeTheme.palette.border,
          fontSize: 14,
        } satisfies TableElement;
        break;
      case "chart":
        newEl = {
          id,
          type: "chart",
          x: 120,
          y: 140,
          w: 520,
          h: 310,
          chartType: "bar",
          title: "Новый график",
          labels: ["Q1", "Q2", "Q3", "Q4"],
          series: [
            {
              name: "Серия 1",
              values: [20, 35, 50, 72],
              color: activeTheme.palette.chartColors[0],
            },
          ],
          showLegend: true,
          showValues: true,
        } satisfies ChartElement;
        break;
      case "diagram":
        newEl = {
          id,
          type: "diagram",
          x: 80,
          y: 160,
          w: 760,
          h: 220,
          diagramType: "flow",
          title: "Схема процесса",
          nodes: [
            {
              id: createId("n"),
              label: "Шаг 1",
              sublabel: "Вводные",
              color: activeTheme.palette.chartColors[0],
            },
            {
              id: createId("n"),
              label: "Шаг 2",
              sublabel: "Обработка",
              color: activeTheme.palette.chartColors[1],
            },
            {
              id: createId("n"),
              label: "Шаг 3",
              sublabel: "Результат",
              color: activeTheme.palette.chartColors[2],
            },
          ],
          edges: [],
        } satisfies DiagramElement;
        newEl.edges = [
          { from: newEl.nodes[0].id, to: newEl.nodes[1].id },
          { from: newEl.nodes[1].id, to: newEl.nodes[2].id },
        ];
        break;
    }

    patchActiveSlide(
      (s) => ({ ...s, elements: [...s.elements, newEl] }),
      true
    );
    setSelectedElementId(id);
  };

  const handleInsertImageDataUrl = (dataUrl: string, alt: string) => {
    const id = createId("el");
    const imgEl: ImageElement = {
      id,
      type: "image",
      x: 260,
      y: 120,
      w: 420,
      h: 280,
      src: dataUrl,
      alt,
      fit: "cover",
      borderRadius: activeTheme.geometry.elementRadius,
    };
    patchActiveSlide(
      (s) => ({ ...s, elements: [...s.elements, imgEl] }),
      true
    );
    setSelectedElementId(id);
  };

  const handleMoveLayer = (elementId: string, dir: 1 | -1) => {
    patchActiveSlide((s) => {
      const idx = s.elements.findIndex((e) => e.id === elementId);
      if (idx < 0) return s;
      const target = idx + dir;
      if (target < 0 || target >= s.elements.length) return s;
      const next = [...s.elements];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...s, elements: next };
    }, true);
  };

  const handleAddSlide = () => {
    if (deck.slides.length >= MAX_SLIDES) return;
    const blank = createBlankSlide("two-column", activeTheme, deck.slides.length);
    const nextSlides = [...deck.slides];
    nextSlides.splice(safeSlideIndex + 1, 0, blank);
    commitDeck({ ...deck, slides: nextSlides });
    setActiveSlideIndex(safeSlideIndex + 1);
    setSelectedElementId(null);
  };

  const handleDuplicateSlide = (idx: number) => {
    if (deck.slides.length >= MAX_SLIDES) return;
    const orig = deck.slides[idx];
    if (!orig) return;
    const copy: Slide = {
      ...structuredClone(orig),
      id: createId("slide"),
      title: `${orig.title} (копия)`,
      elements: orig.elements.map((el) => ({ ...el, id: createId("el") })),
    };
    const nextSlides = [...deck.slides];
    nextSlides.splice(idx + 1, 0, copy);
    commitDeck({ ...deck, slides: nextSlides });
    setActiveSlideIndex(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (deck.slides.length <= 1) return;
    const nextSlides = deck.slides.filter((_, i) => i !== idx);
    commitDeck({ ...deck, slides: nextSlides });
    setActiveSlideIndex(Math.min(idx, nextSlides.length - 1));
    setSelectedElementId(null);
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= deck.slides.length) return;
    const nextSlides = [...deck.slides];
    const [item] = nextSlides.splice(idx, 1);
    nextSlides.splice(target, 0, item);
    commitDeck({ ...deck, slides: nextSlides });
    setActiveSlideIndex(target);
  };

  const handleChangeLayout = (layout: SlideLayoutId) => {
    patchActiveSlide(
      (s) => reflowSlideToLayout(s, layout, activeTheme, safeSlideIndex),
      true
    );
    setSelectedElementId(null);
  };

  const handleApplyTheme = (nextTheme: PresentationTheme) => {
    const rethemed = applyThemeToDeck(deck, nextTheme);
    commitDeck(rethemed);
  };

  const handleCreateCustomStyle = async (prompt: string) => {
    try {
      const res = await fetch("/api/ai/style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, provider }),
      });
      const data = (await res.json()) as {
        theme?: PresentationTheme;
        providerMeta?: ProviderTelemetry;
      };
      const created =
        res.ok && data.theme ? data.theme : buildLocalCustomStyle(prompt);
      await saveCustomStyle(created);
      const all = await listCustomStyles();
      setCustomStyles(all);
      handleApplyTheme(created);
      showToast(
        `Стиль «${created.name}» создан (${data.providerMeta?.modelUsed ?? "локально"})`
      );
    } catch {
      const created = buildLocalCustomStyle(prompt);
      await saveCustomStyle(created);
      const all = await listCustomStyles();
      setCustomStyles(all);
      handleApplyTheme(created);
      showToast(`Стиль «${created.name}» создан`);
    }
  };

  const handleDeleteCustomStyle = async (id: string) => {
    await deleteCustomStyle(id);
    const all = await listCustomStyles();
    setCustomStyles(all);
    if (deck.themeId === id) {
      handleApplyTheme(resolveTheme("editorial"));
    }
  };

  const handleRunAiCommand = async (scope: AiEditScope, command: string) => {
    setAiRunning(true);
    try {
      const res = await fetch("/api/ai/edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deck,
          scope,
          slideId: activeSlide.id,
          elementId: selectedElement?.id,
          command,
          provider,
          customTheme: activeTheme.isCustom ? activeTheme : undefined,
          allowLocalFallback: true,
        }),
      });
      const data = (await res.json()) as {
        summary?: string;
        affectedSlideIds?: string[];
        afterSlides?: Slide[];
        providerMeta?: ProviderTelemetry;
        error?: string;
      };

      if (!res.ok || !data.afterSlides) {
        showToast(data.error || "Не удалось выполнить AI-правку");
        return;
      }

      const proposal: AiEditProposal = {
        scope,
        command,
        summary: data.summary || `Правка по команде «${command}»`,
        affectedSlideIds: data.affectedSlideIds ?? [activeSlide.id],
        beforeSlides: structuredClone(deck.slides),
        afterSlides: data.afterSlides,
        providerMeta: data.providerMeta ?? {
          providerUsed: "groq",
          modelUsed: "openai/gpt-oss-120b",
          fallbackTriggered: false,
          attemptedProviders: ["groq"],
        },
      };
      setPendingProposal(proposal);
    } catch {
      showToast("Ошибка соединения с AI-сервисом");
    } finally {
      setAiRunning(false);
    }
  };

  const handleConfirmProposal = () => {
    if (!pendingProposal) return;
    const nextDeck: Deck = {
      ...deck,
      slides: pendingProposal.afterSlides,
      lastProviderMeta: pendingProposal.providerMeta,
    };
    commitDeck(nextDeck);
    setPendingProposal(null);
    showToast("Правки применены (отмена одним Ctrl+Z)");
  };

  const handleExport = async (format: "pdf" | "pptx") => {
    setExportingFormat(format);
    try {
      await downloadDeckExport(deck, format, activeTheme);
      showToast(`Файл ${format.toUpperCase()} сформирован и скачан`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : `Ошибка экспорта в ${format.toUpperCase()}`
      );
    } finally {
      setExportingFormat(null);
    }
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--surface-canvas)]">
      <EditorToolbar
        title={deck.title}
        onChangeTitle={(next) => commitDeck({ ...deck, title: next })}
        canUndo={canUndo(history)}
        canRedo={canRedo(history)}
        undoCount={history.past.length}
        redoCount={history.future.length}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onInsertElement={handleInsertElement}
        onInsertImageDataUrl={handleInsertImageDataUrl}
        provider={provider}
        onChangeProvider={setProvider}
        onPresent={() => setPresenting(true)}
        onExport={handleExport}
        exportingFormat={exportingFormat}
        saveStatus={saveStatus}
        filmstripOpen={filmstripOpen}
        onToggleFilmstrip={() => setFilmstripOpen((v) => !v)}
        inspectorOpen={inspectorOpen}
        onToggleInspector={() => setInspectorOpen((v) => !v)}
      />

      {/* Compact Mobile Insert & Undo Bar */}
      <div className="md:hidden h-10 bg-white border-b border-[var(--border-hairline)] px-2 flex items-center gap-1 overflow-x-auto shrink-0">
        <button
          type="button"
          onClick={handleUndo}
          disabled={!canUndo(history)}
          className="h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] text-xs disabled:opacity-40 shrink-0"
        >
          Отмена ({history.past.length})
        </button>
        <button
          type="button"
          onClick={handleRedo}
          disabled={!canRedo(history)}
          className="h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] text-xs disabled:opacity-40 shrink-0"
        >
          Повтор
        </button>
        <button
          type="button"
          onClick={() => handleInsertElement("text")}
          className="h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] text-xs shrink-0"
        >
          + Текст
        </button>
        <button
          type="button"
          onClick={() => handleInsertElement("chart")}
          className="h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] text-xs shrink-0"
        >
          + График
        </button>
        <button
          type="button"
          onClick={() => handleInsertElement("table")}
          className="h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] text-xs shrink-0"
        >
          + Таблица
        </button>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <SlideFilmstrip
          slides={deck.slides}
          theme={activeTheme}
          activeIndex={safeSlideIndex}
          onSelectSlide={(idx) => {
            setActiveSlideIndex(idx);
            setSelectedElementId(null);
          }}
          onAddSlide={handleAddSlide}
          onDuplicateSlide={handleDuplicateSlide}
          onDeleteSlide={handleDeleteSlide}
          onMoveSlide={handleMoveSlide}
          mobileOpen={filmstripOpen}
          onCloseMobile={() => setFilmstripOpen(false)}
        />

        <SlideCanvas
          slide={activeSlide}
          theme={activeTheme}
          slideIndex={safeSlideIndex}
          totalSlides={deck.slides.length}
          selectedElementId={selectedElementId}
          onSelectElement={setSelectedElementId}
          onUpdateElementLive={handleUpdateElementLive}
          onCommitElementChange={handleCommitElementChange}
          onCommitWholeElement={handleCommitWholeElement}
        />

        <EditorInspector
          slide={activeSlide}
          theme={activeTheme}
          customStyles={customStyles}
          selectedElement={selectedElement}
          onUpdateElementLive={handleUpdateElementLive}
          onCommitElementChange={handleCommitElementChange}
          onDeleteElement={handleDeleteElement}
          onMoveLayer={handleMoveLayer}
          onUpdateSlideMeta={(patch) =>
            patchActiveSlide((s) => ({ ...s, ...patch }), true)
          }
          onChangeLayout={handleChangeLayout}
          onApplyTheme={handleApplyTheme}
          onCreateCustomStyle={handleCreateCustomStyle}
          onDeleteCustomStyle={handleDeleteCustomStyle}
          onRunAiCommand={handleRunAiCommand}
          aiRunning={aiRunning}
          mobileOpen={inspectorOpen}
          onCloseMobile={() => setInspectorOpen(false)}
        />
      </div>

      {pendingProposal && (
        <AiDiffModal
          proposal={pendingProposal}
          theme={activeTheme}
          onConfirm={handleConfirmProposal}
          onReject={() => setPendingProposal(null)}
        />
      )}

      {presenting && (
        <PresentationMode
          slides={deck.slides}
          theme={activeTheme}
          initialIndex={safeSlideIndex}
          onExit={() => setPresenting(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-12 left-1/2 -translate-x-1/2 z-50 bg-[#16181A] text-white text-xs font-medium px-4 py-2 rounded-[4px] shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
