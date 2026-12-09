"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FileArrowUp,
  Plus,
  SlidersHorizontal,
  Trash,
  Check,
  FileText,
} from "@phosphor-icons/react";
import {
  AiProviderId,
  Deck,
  GenerationMode,
  MAX_SLIDES,
  MIN_SLIDES,
  PresentationTheme,
  ProviderTelemetry,
  Slide,
  SlideLayoutId,
} from "@/types/presentation";
import { BUILTIN_THEMES, getFontStack, resolveTheme } from "@/lib/themes/presets";
import { buildSlideFromDraft } from "@/lib/layout/layouts";
import { buildLocalCustomStyle } from "@/lib/layout/local-draft-builder";
import {
  deleteCustomStyle,
  getSettings,
  listCustomStyles,
  saveCustomStyle,
  saveDeck,
} from "@/lib/storage/db";
import { ScaledSlideFrame } from "@/components/slide/SlideRenderer";
import { ProviderSelector } from "@/components/ai/ProviderSelector";
import { cn, createId } from "@/lib/utils";

type SourceTab = "topic" | "text" | "import";

const PREVIEW_LAYOUTS: { id: SlideLayoutId; label: string }[] = [
  { id: "title", label: "Титульный" },
  { id: "two-column", label: "Две колонки" },
  { id: "chart-focus", label: "Диаграмма" },
  { id: "big-metric", label: "Крупные цифры" },
];

export function CreateStudioClient() {
  const router = useRouter();

  const [sourceTab, setSourceTab] = useState<SourceTab>("topic");
  const [topic, setTopic] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importingFile, setImportingFile] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importData, setImportData] = useState<{
    kind: "pptx" | "docx" | "pdf" | "text";
    title: string;
    plainText: string;
    slideCount?: number;
    pageCount?: number;
    characterCount?: number;
    preservedSlides?: Slide[];
    preservedTheme?: PresentationTheme;
    warnings?: string[];
  } | null>(null);
  const [slideCount, setSlideCount] = useState(8);
  const [mode, setMode] = useState<GenerationMode>("rework");
  const [provider, setProvider] = useState<AiProviderId>("auto");

  const [selectedThemeId, setSelectedThemeId] = useState<string>(
    BUILTIN_THEMES[0].id
  );
  const [customStyles, setCustomStyles] = useState<PresentationTheme[]>([]);
  const [stylePrompt, setStylePrompt] = useState("");
  const [styleCreatorOpen, setStyleCreatorOpen] = useState(false);

  const [previewLayout, setPreviewLayout] = useState<SlideLayoutId>("title");
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamedSlides, setStreamedSlides] = useState<Slide[]>([]);
  const [createdDeckId, setCreatedDeckId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [providerMeta, setProviderMeta] = useState<ProviderTelemetry | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [creatingStyle, setCreatingStyle] = useState(false);

  useEffect(() => {
    listCustomStyles().then(setCustomStyles);
    getSettings().then((s) => setProvider(s.preferredProvider));
  }, []);

  const allThemes = useMemo(
    () => [...BUILTIN_THEMES, ...customStyles],
    [customStyles]
  );

  const activeTheme = useMemo(
    () => resolveTheme(selectedThemeId, customStyles),
    [selectedThemeId, customStyles]
  );

  const previewSlide = useMemo(() => {
    return buildSlideFromDraft(
      {
        layout: previewLayout,
        eyebrow: "Предпросмотр стиля",
        title: topic.trim() || `Стиль «${activeTheme.name}»`,
        subtitle:
          "Оценка типографики, отступов, структурного мотива и контраста палитры.",
        columns: [
          {
            heading: "Типографика и ритм",
            items: [
              `Заголовки: ${activeTheme.typography.headingFont}`,
              `Основной текст: ${activeTheme.typography.bodyFont}`,
            ],
          },
          {
            heading: "Визуальные акценты",
            items: [
              "Автоматический подбор композиций",
              "Защита от обрезания кириллицы",
            ],
          },
        ],
        metrics: [
          { value: "960×540", label: "Базовая сетка холста 16:9" },
          { value: "5 стилей", label: "Разная типографика и мотивы" },
        ],
        chart: {
          chartType: "bar",
          title: "Сравнение показателей по кварталам",
          labels: ["Q1", "Q2", "Q3", "Q4"],
          series: [
            { name: "Факт", values: [28, 44, 61, 79] },
            { name: "Цель", values: [25, 40, 58, 75] },
          ],
        },
      },
      activeTheme,
      0
    );
  }, [activeTheme, previewLayout, topic]);

  const handleCreateCustomStyle = async () => {
    const clean = stylePrompt.trim();
    if (!clean || creatingStyle) return;
    setCreatingStyle(true);
    try {
      const res = await fetch("/api/ai/style", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: clean, provider }),
      });
      const data = (await res.json()) as { theme?: PresentationTheme };
      const newTheme = res.ok && data.theme ? data.theme : buildLocalCustomStyle(clean);
      await saveCustomStyle(newTheme);
      const updated = await listCustomStyles();
      setCustomStyles(updated);
      setSelectedThemeId(newTheme.id);
      setStylePrompt("");
      setStyleCreatorOpen(false);
    } finally {
      setCreatingStyle(false);
    }
  };

  const handleDeleteCustomStyle = async (id: string) => {
    await deleteCustomStyle(id);
    const updated = await listCustomStyles();
    setCustomStyles(updated);
    if (selectedThemeId === id) {
      setSelectedThemeId(BUILTIN_THEMES[0].id);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    setSelectedFile(file);
    setImportData(null);
    setImportError(null);
    if (!file) return;

    setImportingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/import", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        error?: string;
        kind?: "pptx" | "docx" | "pdf" | "text";
        title?: string;
        plainText?: string;
        slideCount?: number;
        pageCount?: number;
        characterCount?: number;
        preservedSlides?: Slide[];
        preservedTheme?: PresentationTheme;
        warnings?: string[];
      };

      if (!res.ok || !json.kind) {
        throw new Error(json.error || "Ошибка импорта файла");
      }

      setImportData({
        kind: json.kind,
        title: json.title || file.name,
        plainText: json.plainText || "",
        slideCount: json.slideCount,
        pageCount: json.pageCount,
        characterCount: json.characterCount,
        preservedSlides: json.preservedSlides,
        preservedTheme: json.preservedTheme,
        warnings: json.warnings,
      });
      if (!topic.trim() && json.title) {
        setTopic(json.title);
      }
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Не удалось разобрать файл"
      );
    } finally {
      setImportingFile(false);
    }
  };

  const handleOpenPreservedPptx = async () => {
    if (!importData?.preservedSlides || !importData.preservedTheme) return;
    await saveCustomStyle(importData.preservedTheme);
    const now = new Date().toISOString();
    const deck: Deck = {
      id: createId("deck"),
      title: topic.trim() || importData.title || "Импортированный PPTX",
      themeId: importData.preservedTheme.id,
      customTheme: importData.preservedTheme,
      slides: importData.preservedSlides,
      createdAt: now,
      updatedAt: now,
      sourceKind: "pptx",
    };
    await saveDeck(deck);
    router.push(`/editor/${deck.id}`);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;

    const effectiveTopic =
      topic.trim() ||
      importData?.title ||
      (selectedFile
        ? selectedFile.name.replace(/\.[^.]+$/, "")
        : sourceText.trim().slice(0, 60) || "Новая презентация");

    const effectiveSourceText =
      sourceTab === "text"
        ? sourceText
        : sourceTab === "import"
          ? importData?.plainText ||
            (selectedFile ? `Материал из файла: ${selectedFile.name}` : "")
          : "";

    setIsGenerating(true);
    setStreamedSlides([]);
    setCreatedDeckId(null);
    setProviderMeta(null);
    setErrorMsg(null);
    setStatusMessage("Подключение к AI-потоку генерации…");

    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: effectiveTopic,
          sourceText: effectiveSourceText,
          slideCount,
          mode,
          themeId: activeTheme.id,
          customTheme: activeTheme.isCustom ? activeTheme : undefined,
          provider,
          allowLocalFallback: true,
        }),
      });

      if (!response.ok || !response.body) {
        const txt = await response.text().catch(() => "Ошибка сервера");
        throw new Error(txt);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finalTitle = effectiveTopic;
      let finalSlides: Slide[] = [];
      let finalMeta: ProviderTelemetry | undefined;

      const processBlock = (block: string) => {
        const lines = block.split("\n");
        let eventType = "message";
        let dataLine = "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLine += line.slice(5).trim();
          }
        }
        if (!dataLine) return;
        const payload = JSON.parse(dataLine) as Record<string, unknown>;

        if (eventType === "status") {
          setStatusMessage(String(payload.message ?? ""));
        } else if (eventType === "outline") {
          if (typeof payload.title === "string") finalTitle = payload.title;
          if (payload.providerMeta) {
            finalMeta = payload.providerMeta as ProviderTelemetry;
            setProviderMeta(finalMeta);
          }
          setStatusMessage(
            `Генерация слайдов (${String(payload.totalSlides ?? slideCount)})…`
          );
        } else if (eventType === "slide") {
          const slide = payload.slide as Slide;
          const idx = Number(payload.index ?? 0);
          const total = Number(payload.total ?? slideCount);
          setStatusMessage(`Слайд ${idx + 1} из ${total} готов`);
          setStreamedSlides((prev) => [...prev, slide]);
        } else if (eventType === "done") {
          if (typeof payload.title === "string") finalTitle = payload.title;
          if (Array.isArray(payload.slides)) {
            finalSlides = payload.slides as Slide[];
          }
          if (payload.providerMeta) {
            finalMeta = payload.providerMeta as ProviderTelemetry;
            setProviderMeta(finalMeta);
          }
        } else if (eventType === "error") {
          const base = String(payload.message ?? "Ошибка AI-генерации");
          const det = payload.details ? ` (${String(payload.details)})` : "";
          throw new Error(`${base}${det}`);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let sepIndex = buffer.indexOf("\n\n");
        while (sepIndex !== -1) {
          const block = buffer.slice(0, sepIndex).trim();
          buffer = buffer.slice(sepIndex + 2);
          if (block) processBlock(block);
          sepIndex = buffer.indexOf("\n\n");
        }
      }

      if (buffer.trim()) {
        processBlock(buffer.trim());
      }

      if (finalSlides.length === 0) {
        throw new Error("Не получены слайды от сервера");
      }

      const now = new Date().toISOString();
      const deck: Deck = {
        id: createId("deck"),
        title: finalTitle,
        themeId: activeTheme.id,
        customTheme: activeTheme.isCustom ? activeTheme : undefined,
        slides: finalSlides,
        createdAt: now,
        updatedAt: now,
        sourceKind:
          sourceTab === "text"
            ? "text"
            : sourceTab === "import"
              ? importData?.kind === "pdf"
                ? "pdf"
                : importData?.kind === "pptx"
                  ? "pptx"
                  : "docx"
              : "prompt",
        lastProviderMeta: finalMeta,
      };

      await saveDeck(deck);
      setCreatedDeckId(deck.id);
      setStatusMessage(`Готово: ${deck.slides.length} слайдов сохранено локально.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Не удалось выполнить генерацию"
      );
      setStatusMessage("Генерация остановлена из-за ошибки.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="flex-1 mx-auto w-full max-w-[1360px] px-4 sm:px-6 py-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--border-hairline)]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            Студия создания
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Выберите источник, объём, режим работы с текстом и архитектурный стиль
            оформления.
          </p>
        </div>
        <ProviderSelector value={provider} onChange={setProvider} />
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Column */}
        <form
          onSubmit={handleGenerate}
          className="lg:col-span-5 bg-white border border-[var(--border-hairline)] rounded-[6px] p-5 space-y-5"
        >
          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Источник материала
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
              {(
                [
                  { id: "topic", label: "По теме" },
                  { id: "text", label: "Текст" },
                  { id: "import", label: "Файл" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSourceTab(tab.id)}
                  className={cn(
                    "h-8 rounded-[3px] text-xs font-medium transition-colors cursor-pointer",
                    sourceTab === tab.id
                      ? "bg-white text-[var(--ink-primary)] shadow-xs"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {sourceTab === "topic" && (
            <div>
              <label
                htmlFor="deck-topic"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                Тема или задача презентации
              </label>
              <textarea
                id="deck-topic"
                rows={3}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Например: Итоги цифровизации логистики за 2026 год и план автоматизации складов"
                className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-white p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          )}

          {sourceTab === "text" && (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="deck-title-text"
                  className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
                >
                  Заголовок (необязательно)
                </label>
                <input
                  id="deck-title-text"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Название презентации"
                  className="w-full h-9 px-3 rounded-[4px] border border-[var(--border-hairline)] text-sm text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label
                  htmlFor="deck-source-text"
                  className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
                >
                  Исходный текст, тезисы или статья
                </label>
                <textarea
                  id="deck-source-text"
                  rows={6}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Вставьте готовый текст или структуру по абзацам…"
                  className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-white p-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {sourceTab === "import" && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Импорт DOCX, PDF или PPTX
              </label>
              <label className="flex flex-col items-center justify-center gap-2 border border-dashed border-[#B6BCC4] hover:border-[var(--accent)] rounded-[6px] p-5 bg-[var(--surface-canvas)] cursor-pointer transition-colors">
                <FileArrowUp size={24} className="text-[var(--ink-secondary)]" />
                <span className="text-sm font-medium text-[var(--ink-primary)] text-center">
                  {importingFile
                    ? "Разбор файла…"
                    : selectedFile
                      ? selectedFile.name
                      : "Выберите файл .docx, .pdf или .pptx"}
                </span>
                <span className="text-xs text-[var(--ink-secondary)] text-center">
                  Для PPTX поддерживается импорт с сохранением дизайна и вёрстки
                </span>
                <input
                  data-testid="import-file-input"
                  type="file"
                  accept=".docx,.pdf,.pptx,.txt"
                  className="sr-only"
                  onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)}
                />
              </label>

              {importError && (
                <div
                  role="alert"
                  className="p-2.5 rounded-[4px] bg-red-50 border border-red-200 text-xs text-[var(--danger)]"
                >
                  {importError}
                </div>
              )}

              {importData && (
                <div
                  data-testid="import-result-card"
                  className="p-3 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] truncate">
                      <FileText size={14} />
                      {importData.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleFileUpload(null)}
                      className="text-[var(--danger)] hover:underline cursor-pointer shrink-0"
                    >
                      Сбросить
                    </button>
                  </div>

                  <div className="text-[11px] text-[var(--ink-secondary)] font-mono">
                    {importData.kind === "pptx"
                      ? `PPTX · слайдов: ${importData.slideCount ?? 0}`
                      : importData.kind === "pdf"
                        ? `PDF · страниц: ${importData.pageCount ?? 1} · символов: ${importData.characterCount ?? 0}`
                        : `Документ · символов: ${importData.characterCount ?? 0}`}
                  </div>

                  {importData.warnings && importData.warnings.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-[3px]">
                      {importData.warnings.join(" ")}
                    </div>
                  )}

                  {importData.kind === "pptx" && importData.preservedSlides && (
                    <div className="pt-1 flex flex-col gap-2">
                      <button
                        type="button"
                        data-testid="pptx-open-preserved"
                        onClick={handleOpenPreservedPptx}
                        className="w-full h-9 rounded-[4px] bg-[var(--ink-primary)] hover:opacity-90 text-white text-xs font-medium cursor-pointer"
                      >
                        Открыть с сохранением дизайна ({importData.slideCount} сл.)
                      </button>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        Или нажмите «Собрать презентацию» ниже, чтобы пересобрать
                        текст в выбранном стиле через AI.
                      </p>
                    </div>
                  )}

                  {importData.kind !== "pptx" && importData.plainText && (
                    <textarea
                      rows={4}
                      value={importData.plainText}
                      onChange={(e) =>
                        setImportData({ ...importData, plainText: e.target.value })
                      }
                      aria-label="Извлечённый текст документа"
                      className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-white p-2 text-xs text-[var(--ink-primary)]"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Slide count 3..20 */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="slide-count-range"
                className="text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Количество слайдов
              </label>
              <span className="font-mono text-xs font-semibold text-[var(--ink-primary)] tabular-nums bg-[var(--surface-subtle)] px-2 py-0.5 rounded-[3px]">
                {slideCount}
              </span>
            </div>
            <input
              id="slide-count-range"
              type="range"
              min={MIN_SLIDES}
              max={MAX_SLIDES}
              value={slideCount}
              onChange={(e) => setSlideCount(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-[var(--ink-secondary)] mt-0.5">
              <span>{MIN_SLIDES}</span>
              <span>10</span>
              <span>{MAX_SLIDES}</span>
            </div>
          </div>

          {/* Processing Mode */}
          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
              Обработка исходного материала
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode("rework")}
                className={cn(
                  "text-left p-2.5 rounded-[4px] border transition-colors cursor-pointer",
                  mode === "rework"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-hairline)] bg-white hover:bg-[var(--surface-canvas)]"
                )}
              >
                <div className="text-xs font-semibold text-[var(--ink-primary)]">
                  AI-переработка
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Тезисы, графики и смена композиций
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMode("preserve")}
                className={cn(
                  "text-left p-2.5 rounded-[4px] border transition-colors cursor-pointer",
                  mode === "preserve"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--border-hairline)] bg-white hover:bg-[var(--surface-canvas)]"
                )}
              >
                <div className="text-xs font-semibold text-[var(--ink-primary)]">
                  Сохранить формулировки
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                  Точный текст без переписывания
                </div>
              </button>
            </div>
          </div>

          {/* Style Gallery */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Стиль оформления ({allThemes.length})
              </span>
              <button
                type="button"
                onClick={() => setStyleCreatorOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                <SlidersHorizontal size={13} />
                <span>Создать стиль</span>
              </button>
            </div>

            {styleCreatorOpen && (
              <div className="mb-3 p-3 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-2">
                <label
                  htmlFor="custom-style-prompt"
                  className="block text-xs font-medium text-[var(--ink-primary)]"
                >
                  Опишите стиль по промпту
                </label>
                <input
                  id="custom-style-prompt"
                  type="text"
                  value={stylePrompt}
                  onChange={(e) => setStylePrompt(e.target.value)}
                  placeholder="Например: тёмный графитовый с золотым акцентом и антиквой"
                  className="w-full h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setStyleCreatorOpen(false)}
                    className="h-7 px-2.5 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs text-[var(--ink-secondary)] cursor-pointer"
                  >
                    Отмена
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustomStyle}
                    className="h-7 px-3 rounded-[4px] bg-[var(--accent)] text-white text-xs font-medium cursor-pointer"
                  >
                    Сгенерировать
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allThemes.map((t) => {
                const selected = t.id === activeTheme.id;
                return (
                  <div
                    key={t.id}
                    className={cn(
                      "relative group rounded-[4px] border p-2.5 transition-colors flex items-start gap-2.5 cursor-pointer",
                      selected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                        : "border-[var(--border-hairline)] hover:border-[#B6BCC4]"
                    )}
                    onClick={() => setSelectedThemeId(t.id)}
                  >
                    {/* Genuine miniature style swatch */}
                    <div
                      className="w-11 h-8 shrink-0 border overflow-hidden relative flex flex-col justify-between p-1"
                      style={{
                        backgroundColor: t.palette.bg,
                        borderColor: t.palette.border,
                        borderRadius: `${Math.min(4, t.geometry.cardRadius)}px`,
                      }}
                    >
                      <div
                        className="h-1 w-5"
                        style={{ backgroundColor: t.palette.accent }}
                      />
                      <span
                        className="text-[9px] leading-none font-bold"
                        style={{
                          color: t.palette.ink,
                          fontFamily: getFontStack(t.typography.headingFont),
                        }}
                      >
                        Аа
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">
                          {t.name}
                        </span>
                        {selected && (
                          <Check
                            size={13}
                            weight="bold"
                            className="text-[var(--accent)] shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] truncate mt-0.5">
                        {t.typography.headingFont}
                      </p>
                    </div>

                    {t.isCustom && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDeleteCustomStyle(t.id);
                        }}
                        aria-label={`Удалить стиль ${t.name}`}
                        className="p-1 text-[var(--ink-secondary)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-[4px] bg-red-50 border border-red-200 text-xs text-[var(--danger)]"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full h-10 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus size={16} weight="bold" />
            <span>
              {isGenerating
                ? "Идёт сборка слайдов…"
                : "Собрать презентацию"}
            </span>
          </button>
        </form>

        {/* Right Preview & Storyboard Stage */}
        <section className="lg:col-span-7 space-y-4">
          {streamedSlides.length === 0 ? (
            <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Предпросмотр стиля «{activeTheme.name}»
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {activeTheme.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {PREVIEW_LAYOUTS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setPreviewLayout(l.id)}
                      className={cn(
                        "h-7 px-2.5 rounded-[4px] text-xs font-medium border transition-colors cursor-pointer",
                        previewLayout === l.id
                          ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                          : "bg-white border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      )}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-[var(--border-hairline)] rounded-[4px] overflow-hidden">
                <ScaledSlideFrame
                  slide={previewSlide}
                  theme={activeTheme}
                  slideIndex={0}
                  totalSlides={slideCount}
                  interactiveCharts
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                <span>
                  Шрифты:{" "}
                  <strong className="text-[var(--ink-primary)] font-medium">
                    {activeTheme.typography.headingFont}
                  </strong>{" "}
                  +{" "}
                  <strong className="text-[var(--ink-primary)] font-medium">
                    {activeTheme.typography.bodyFont}
                  </strong>
                </span>
                <span className="font-mono tabular-nums">
                  960 × 540 (16:9)
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[var(--border-hairline)] rounded-[6px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Раскадровка презентации
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                    {statusMessage}
                  </p>
                  {providerMeta && (
                    <div
                      data-testid="generation-provider-badge"
                      className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]"
                    >
                      <span className="font-mono bg-[var(--surface-canvas)] border border-[var(--border-hairline)] px-2 py-0.5 rounded-[3px] text-[var(--ink-primary)]">
                        {providerMeta.modelUsed}
                      </span>
                      {providerMeta.fallbackTriggered && (
                        <span className="text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-[3px]">
                          Fallback: {providerMeta.fallbackReason}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {createdDeckId && (
                  <button
                    type="button"
                    onClick={() => router.push(`/editor/${createdDeckId}`)}
                    className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium cursor-pointer"
                  >
                    <span>Открыть презентацию</span>
                    <ArrowRight size={15} weight="bold" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {streamedSlides.map((sl, idx) => (
                  <div
                    key={sl.id}
                    className="animate-slide-reveal border border-[var(--border-hairline)] rounded-[4px] overflow-hidden bg-[var(--surface-canvas)]"
                  >
                    <ScaledSlideFrame
                      slide={sl}
                      theme={activeTheme}
                      slideIndex={idx}
                      totalSlides={streamedSlides.length}
                    />
                    <div className="px-3 py-2 bg-white border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                        {idx + 1}. {sl.title}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--ink-secondary)] shrink-0">
                        {sl.layout}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
