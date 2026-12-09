"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowArcLeft,
  ArrowArcRight,
  ArrowLeft,
  ChartBar,
  Export,
  FlowArrow,
  Image as ImageIcon,
  List,
  Play,
  SlidersHorizontal,
  Square,
  Table as TableIcon,
  TextT,
} from "@phosphor-icons/react";
import { AiProviderId } from "@/types/presentation";
import { ProviderSelector } from "@/components/ai/ProviderSelector";

export type InsertElementType =
  | "text"
  | "shape"
  | "table"
  | "chart"
  | "diagram";

interface EditorToolbarProps {
  title: string;
  onChangeTitle: (next: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onInsertElement: (kind: InsertElementType) => void;
  onInsertImageDataUrl: (dataUrl: string, alt: string) => void;
  provider: AiProviderId;
  onChangeProvider: (p: AiProviderId) => void;
  onPresent: () => void;
  onExport: (format: "pdf" | "pptx") => void;
  exportingFormat: "pdf" | "pptx" | null;
  saveStatus: "saved" | "saving";
  filmstripOpen: boolean;
  onToggleFilmstrip: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
}

export function EditorToolbar({
  title,
  onChangeTitle,
  canUndo,
  canRedo,
  undoCount,
  redoCount,
  onUndo,
  onRedo,
  onInsertElement,
  onInsertImageDataUrl,
  provider,
  onChangeProvider,
  onPresent,
  onExport,
  exportingFormat,
  saveStatus,
  filmstripOpen,
  onToggleFilmstrip,
  inspectorOpen,
  onToggleInspector,
}: EditorToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onInsertImageDataUrl(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <header className="h-14 bg-white border-b border-[var(--border-hairline)] px-3 flex items-center justify-between gap-2 shrink-0 z-30">
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleFilmstrip}
          aria-expanded={filmstripOpen}
          aria-label="Переключить список слайдов"
          className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-primary)] cursor-pointer shrink-0"
        >
          <List size={17} />
        </button>

        <Link
          href="/"
          title="К списку проектов"
          aria-label="К списку проектов"
          className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-canvas)] shrink-0"
        >
          <ArrowLeft size={16} />
        </Link>

        <input
          type="text"
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          aria-label="Название презентации"
          className="h-8 px-2 rounded-[4px] text-sm font-semibold text-[var(--ink-primary)] border border-transparent hover:border-[var(--border-hairline)] focus:border-[var(--accent)] focus:bg-white focus:outline-none w-36 sm:w-56 truncate"
        />

        <span className="hidden xl:inline text-[11px] text-[var(--ink-secondary)] whitespace-nowrap">
          {saveStatus === "saving" ? "Сохранение…" : "Сохранено"}
        </span>
      </div>

      {/* Undo / Redo + Insert tools */}
      <div className="hidden md:flex items-center gap-1 bg-[var(--surface-canvas)] border border-[var(--border-hairline)] rounded-[4px] px-1.5 py-1">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={`Отменить (Ctrl+Z) · шагов: ${undoCount}`}
          aria-label="Отменить"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
        >
          <ArrowArcLeft size={14} />
          <span className="font-mono text-[10px] tabular-nums">{undoCount}</span>
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={`Повторить (Ctrl+Y) · шагов: ${redoCount}`}
          aria-label="Повторить"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
        >
          <ArrowArcRight size={14} />
          <span className="font-mono text-[10px] tabular-nums">{redoCount}</span>
        </button>

        <span className="w-px h-4 bg-[var(--border-hairline)] mx-1" />

        <button
          type="button"
          onClick={() => onInsertElement("text")}
          title="Добавить текст"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <TextT size={14} />
          <span className="hidden xl:inline">Текст</span>
        </button>
        <button
          type="button"
          onClick={() => imageInputRef.current?.click()}
          title="Добавить изображение"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <ImageIcon size={14} />
          <span className="hidden xl:inline">Фото</span>
        </button>
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageFile}
          className="sr-only"
        />
        <button
          type="button"
          onClick={() => onInsertElement("table")}
          title="Добавить таблицу"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <TableIcon size={14} />
          <span className="hidden xl:inline">Таблица</span>
        </button>
        <button
          type="button"
          onClick={() => onInsertElement("chart")}
          title="Добавить диаграмму"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <ChartBar size={14} />
          <span className="hidden xl:inline">График</span>
        </button>
        <button
          type="button"
          onClick={() => onInsertElement("diagram")}
          title="Добавить схему"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <FlowArrow size={14} />
          <span className="hidden xl:inline">Схема</span>
        </button>
        <button
          type="button"
          onClick={() => onInsertElement("shape")}
          title="Добавить фигуру"
          className="h-7 px-2 inline-flex items-center gap-1 rounded-[3px] text-xs font-medium text-[var(--ink-primary)] hover:bg-white cursor-pointer"
        >
          <Square size={14} />
          <span className="hidden xl:inline">Фигура</span>
        </button>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden xl:block">
          <ProviderSelector
            compact
            value={provider}
            onChange={onChangeProvider}
          />
        </div>

        <button
          type="button"
          onClick={onPresent}
          className="h-8 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-white hover:bg-[var(--surface-canvas)] text-xs font-medium text-[var(--ink-primary)] cursor-pointer"
        >
          <Play size={14} weight="fill" />
          <span className="hidden sm:inline">Показ</span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            className="h-8 px-2.5 sm:px-3 inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium cursor-pointer"
          >
            <Export size={14} weight="bold" />
            <span>{exportingFormat ? `Экспорт ${exportingFormat.toUpperCase()}…` : "Экспорт"}</span>
          </button>

          {exportOpen && (
            <div
              onMouseLeave={() => setExportOpen(false)}
              className="absolute right-0 mt-1.5 w-52 bg-white border border-[var(--border-hairline)] rounded-[6px] shadow-lg py-1 z-40"
            >
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExport("pdf");
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-[var(--surface-canvas)] cursor-pointer"
              >
                <div className="font-semibold text-[var(--ink-primary)]">
                  Векторный PDF
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Выделяемый текст и кириллица
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExportOpen(false);
                  onExport("pptx");
                }}
                className="w-full text-left px-3 py-2 text-xs hover:bg-[var(--surface-canvas)] cursor-pointer"
              >
                <div className="font-semibold text-[var(--ink-primary)]">
                  Редактируемый PPTX
                </div>
                <div className="text-[11px] text-[var(--ink-secondary)]">
                  Нативные графики, таблицы и шрифты
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleInspector}
          aria-expanded={inspectorOpen}
          aria-label="Переключить инспектор"
          className="xl:hidden h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-primary)] cursor-pointer"
        >
          <SlidersHorizontal size={16} />
        </button>
      </div>
    </header>
  );
}
