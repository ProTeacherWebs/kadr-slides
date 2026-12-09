"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ListBullets,
  Plus,
  TextAlignCenter,
  TextAlignLeft,
  TextAlignRight,
  TextB,
  TextItalic,
  TextUnderline,
  Trash,
  X,
} from "@phosphor-icons/react";
import {
  AiEditScope,
  ChartType,
  DiagramType,
  PresentationTheme,
  ShapeType,
  Slide,
  SlideElement,
  SlideLayoutId,
} from "@/types/presentation";
import { AVAILABLE_FONT_NAMES, BUILTIN_THEMES, getFontStack } from "@/lib/themes/presets";
import { LAYOUT_CATALOG } from "@/lib/layout/layouts";
import { checkElementOverflow, fitTextElement } from "@/lib/layout/overflow-engine";
import { AiAssistantPanel } from "./AiAssistantPanel";
import { cn, createId } from "@/lib/utils";

export type InspectorTab = "properties" | "ai" | "layout";

interface EditorInspectorProps {
  slide: Slide;
  theme: PresentationTheme;
  customStyles: PresentationTheme[];
  selectedElement: SlideElement | null;
  onUpdateElementLive: (elementId: string, patch: Partial<SlideElement>) => void;
  onCommitElementChange: (elementId: string, patch: Partial<SlideElement>) => void;
  onDeleteElement: (elementId: string) => void;
  onMoveLayer: (elementId: string, dir: 1 | -1) => void;
  onUpdateSlideMeta: (patch: Partial<Slide>) => void;
  onChangeLayout: (layout: SlideLayoutId) => void;
  onApplyTheme: (theme: PresentationTheme) => void;
  onCreateCustomStyle: (prompt: string) => Promise<void>;
  onDeleteCustomStyle: (id: string) => Promise<void>;
  onRunAiCommand: (scope: AiEditScope, command: string) => Promise<void>;
  aiRunning: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function EditorInspector({
  slide,
  theme,
  customStyles,
  selectedElement,
  onUpdateElementLive,
  onCommitElementChange,
  onDeleteElement,
  onMoveLayer,
  onUpdateSlideMeta,
  onChangeLayout,
  onApplyTheme,
  onCreateCustomStyle,
  onDeleteCustomStyle,
  onRunAiCommand,
  aiRunning,
  mobileOpen,
  onCloseMobile,
}: EditorInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>("properties");
  const [stylePrompt, setStylePrompt] = useState("");
  const [creatingStyle, setCreatingStyle] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  const allThemes = [...BUILTIN_THEMES, ...customStyles];

  const handleStyleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stylePrompt.trim() || creatingStyle) return;
    setCreatingStyle(true);
    try {
      await onCreateCustomStyle(stylePrompt.trim());
      setStylePrompt("");
    } finally {
      setCreatingStyle(false);
    }
  };

  const renderElementProperties = () => {
    if (!selectedElement) {
      return (
        <div className="space-y-4">
          <div className="p-3 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)] text-xs text-[var(--ink-secondary)]">
            Кликните любой блок на слайде, чтобы настроить шрифт, цвета, данные
            диаграммы или таблицы.
          </div>

          <div>
            <label
              htmlFor="slide-title-meta"
              className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
            >
              Заголовок слайда в структуре
            </label>
            <input
              id="slide-title-meta"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlideMeta({ title: e.target.value })}
              className="w-full h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="slide-bg-color"
              className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
            >
              Фон слайда
            </label>
            <div className="flex items-center gap-2">
              <input
                id="slide-bg-color"
                type="color"
                value={slide.background?.color || theme.palette.bg}
                onChange={(e) =>
                  onUpdateSlideMeta({
                    background: { ...slide.background, color: e.target.value },
                  })
                }
                className="h-8 w-10 rounded-[4px] border border-[var(--border-hairline)] cursor-pointer"
              />
              {slide.background?.color && (
                <button
                  type="button"
                  onClick={() => onUpdateSlideMeta({ background: undefined })}
                  className="text-xs text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Сбросить к теме
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="slide-notes-meta"
              className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
            >
              Заметки спикера
            </label>
            <textarea
              id="slide-notes-meta"
              rows={4}
              value={slide.notes ?? ""}
              onChange={(e) => onUpdateSlideMeta({ notes: e.target.value })}
              placeholder="Тезисы для выступления в полноэкранном режиме…"
              className="w-full rounded-[4px] border border-[var(--border-hairline)] p-2.5 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>
      );
    }

    const commonActions = (
      <div className="pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onMoveLayer(selectedElement.id, 1)}
            title="На передний план"
            className="h-7 px-2 rounded-[4px] border border-[var(--border-hairline)] text-xs inline-flex items-center gap-1 hover:bg-[var(--surface-canvas)] cursor-pointer"
          >
            <ArrowUp size={13} />
            <span>Выше</span>
          </button>
          <button
            type="button"
            onClick={() => onMoveLayer(selectedElement.id, -1)}
            title="На задний план"
            className="h-7 px-2 rounded-[4px] border border-[var(--border-hairline)] text-xs inline-flex items-center gap-1 hover:bg-[var(--surface-canvas)] cursor-pointer"
          >
            <ArrowDown size={13} />
            <span>Ниже</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => onDeleteElement(selectedElement.id)}
          className="h-7 px-2.5 rounded-[4px] border border-red-200 bg-red-50 text-[var(--danger)] text-xs font-medium inline-flex items-center gap-1 hover:bg-red-100 cursor-pointer"
        >
          <Trash size={13} />
          <span>Удалить</span>
        </button>
      </div>
    );

    if (selectedElement.type === "text") {
      const overflow = checkElementOverflow(selectedElement);
      return (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="prop-text-content"
              className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
            >
              Текст блока
            </label>
            <textarea
              id="prop-text-content"
              rows={3}
              value={selectedElement.text}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, { text: e.target.value })
              }
              className="w-full rounded-[4px] border border-[var(--border-hairline)] p-2 text-xs text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="font-size-slider"
                className="text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Размер шрифта
              </label>
              <span className="font-mono text-xs tabular-nums text-[var(--ink-primary)]">
                {selectedElement.fontSize} px
              </span>
            </div>
            <input
              id="font-size-slider"
              data-testid="font-size-slider"
              type="range"
              min={10}
              max={96}
              value={selectedElement.fontSize}
              onChange={(e) =>
                onUpdateElementLive(selectedElement.id, {
                  fontSize: Number(e.target.value),
                })
              }
              onMouseUp={(e) =>
                onCommitElementChange(selectedElement.id, {
                  fontSize: Number((e.target as HTMLInputElement).value),
                })
              }
              onTouchEnd={(e) =>
                onCommitElementChange(selectedElement.id, {
                  fontSize: Number((e.target as HTMLInputElement).value),
                })
              }
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            {overflow.overflows && (
              <button
                type="button"
                onClick={() => {
                  const fitted = fitTextElement(selectedElement);
                  onCommitElementChange(selectedElement.id, {
                    fontSize: fitted.element.fontSize,
                    lineHeight: fitted.element.lineHeight,
                  });
                }}
                className="mt-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-[3px] hover:bg-amber-100 cursor-pointer"
              >
                Автоподгон до {overflow.suggestedFontSize} px
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="prop-font-family"
              className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
            >
              Шрифт
            </label>
            <select
              id="prop-font-family"
              value={selectedElement.fontFamily}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  fontFamily: e.target.value,
                })
              }
              className="w-full h-8 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs text-[var(--ink-primary)]"
            >
              {AVAILABLE_FONT_NAMES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Начертание и выравнивание
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                aria-label="Жирный"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    fontWeight: selectedElement.fontWeight >= 600 ? 400 : 700,
                  })
                }
                className={cn(
                  "h-8 w-8 inline-flex items-center justify-center rounded-[4px] border cursor-pointer",
                  selectedElement.fontWeight >= 600
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] text-[var(--ink-primary)]"
                )}
              >
                <TextB size={15} weight="bold" />
              </button>
              <button
                type="button"
                aria-label="Курсив"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    italic: !selectedElement.italic,
                  })
                }
                className={cn(
                  "h-8 w-8 inline-flex items-center justify-center rounded-[4px] border cursor-pointer",
                  selectedElement.italic
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] text-[var(--ink-primary)]"
                )}
              >
                <TextItalic size={15} />
              </button>
              <button
                type="button"
                aria-label="Подчёркнутый"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    underline: !selectedElement.underline,
                  })
                }
                className={cn(
                  "h-8 w-8 inline-flex items-center justify-center rounded-[4px] border cursor-pointer",
                  selectedElement.underline
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] text-[var(--ink-primary)]"
                )}
              >
                <TextUnderline size={15} />
              </button>
              <button
                type="button"
                aria-label="Список"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    bullets: !selectedElement.bullets,
                  })
                }
                className={cn(
                  "h-8 w-8 inline-flex items-center justify-center rounded-[4px] border cursor-pointer",
                  selectedElement.bullets
                    ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border-hairline)] text-[var(--ink-primary)]"
                )}
              >
                <ListBullets size={15} />
              </button>

              <span className="w-px h-5 bg-[var(--border-hairline)] mx-0.5" />

              {(["left", "center", "right"] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  aria-label={`Выравнивание ${al}`}
                  onClick={() =>
                    onCommitElementChange(selectedElement.id, { align: al })
                  }
                  className={cn(
                    "h-8 w-8 inline-flex items-center justify-center rounded-[4px] border cursor-pointer",
                    selectedElement.align === al
                      ? "bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--border-hairline)] text-[var(--ink-primary)]"
                  )}
                >
                  {al === "left" ? (
                    <TextAlignLeft size={15} />
                  ) : al === "center" ? (
                    <TextAlignCenter size={15} />
                  ) : (
                    <TextAlignRight size={15} />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prop-text-color"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
              >
                Цвет текста
              </label>
              <input
                id="prop-text-color"
                type="color"
                value={selectedElement.color}
                onChange={(e) =>
                  onCommitElementChange(selectedElement.id, { color: e.target.value })
                }
                className="w-full h-8 rounded-[4px] border border-[var(--border-hairline)] cursor-pointer"
              />
            </div>
            <div>
              <label
                htmlFor="prop-text-bg"
                className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1"
              >
                Фон блока
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="prop-text-bg"
                  type="color"
                  value={selectedElement.backgroundColor || "#FFFFFF"}
                  onChange={(e) =>
                    onCommitElementChange(selectedElement.id, {
                      backgroundColor: e.target.value,
                    })
                  }
                  className="flex-1 h-8 rounded-[4px] border border-[var(--border-hairline)] cursor-pointer"
                />
                {selectedElement.backgroundColor && (
                  <button
                    type="button"
                    onClick={() =>
                      onCommitElementChange(selectedElement.id, {
                        backgroundColor: undefined,
                        borderColor: undefined,
                      })
                    }
                    title="Убрать фон"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-[4px] border border-[var(--border-hairline)] text-[var(--ink-secondary)] cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="prop-line-height"
                className="text-xs font-semibold text-[var(--ink-secondary)]"
              >
                Межстрочный интервал
              </label>
              <span className="font-mono text-xs tabular-nums">
                {selectedElement.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              id="prop-line-height"
              type="range"
              min={1.05}
              max={2.0}
              step={0.05}
              value={selectedElement.lineHeight}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  lineHeight: Number(e.target.value),
                })
              }
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>

          {commonActions}
        </div>
      );
    }

    if (selectedElement.type === "chart") {
      const firstSeries = selectedElement.series[0];
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Тип диаграммы
            </label>
            <select
              value={selectedElement.chartType}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  chartType: e.target.value as ChartType,
                })
              }
              className="w-full h-8 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs"
            >
              <option value="bar">Столбчатая (Bar)</option>
              <option value="line">Линейная (Line)</option>
              <option value="area">С областями (Area)</option>
              <option value="pie">Круговая (Pie)</option>
              <option value="donut">Кольцевая (Donut)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Заголовок диаграммы
            </label>
            <input
              type="text"
              value={selectedElement.title}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, { title: e.target.value })
              }
              className="w-full h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] text-xs"
            />
          </div>

          <div className="flex items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedElement.showLegend}
                onChange={(e) =>
                  onCommitElementChange(selectedElement.id, {
                    showLegend: e.target.checked,
                  })
                }
              />
              <span>Легенда</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedElement.showValues}
                onChange={(e) =>
                  onCommitElementChange(selectedElement.id, {
                    showValues: e.target.checked,
                  })
                }
              />
              <span>Подписи цифр</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Данные графика
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const nextLabels = [
                      ...selectedElement.labels,
                      `Категория ${selectedElement.labels.length + 1}`,
                    ];
                    const nextSeries = selectedElement.series.map((s) => ({
                      ...s,
                      values: [...s.values, 30],
                    }));
                    onCommitElementChange(selectedElement.id, {
                      labels: nextLabels,
                      series: nextSeries,
                    });
                  }}
                  className="px-2 h-6 rounded-[3px] border border-[var(--border-hairline)] text-[11px] hover:bg-[var(--surface-canvas)] cursor-pointer"
                >
                  + Строка
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idx = selectedElement.series.length;
                    const color =
                      theme.palette.chartColors[
                        idx % theme.palette.chartColors.length
                      ];
                    onCommitElementChange(selectedElement.id, {
                      series: [
                        ...selectedElement.series,
                        {
                          name: `Серия ${idx + 1}`,
                          values: selectedElement.labels.map(() => 25),
                          color,
                        },
                      ],
                    });
                  }}
                  className="px-2 h-6 rounded-[3px] border border-[var(--border-hairline)] text-[11px] hover:bg-[var(--surface-canvas)] cursor-pointer"
                >
                  + Серия
                </button>
              </div>
            </div>

            <div className="border border-[var(--border-hairline)] rounded-[4px] overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <thead className="bg-[var(--surface-canvas)]">
                  <tr>
                    <th className="p-1.5 text-left border-b border-[var(--border-hairline)]">
                      Метка
                    </th>
                    {selectedElement.series.map((s, sIdx) => (
                      <th
                        key={sIdx}
                        className="p-1.5 text-left border-b border-[var(--border-hairline)]"
                      >
                        <input
                          type="text"
                          value={s.name}
                          onChange={(e) => {
                            const nextSeries = selectedElement.series.map(
                              (item, i) =>
                                i === sIdx ? { ...item, name: e.target.value } : item
                            );
                            onCommitElementChange(selectedElement.id, {
                              series: nextSeries,
                            });
                          }}
                          className="w-16 bg-white border border-[var(--border-hairline)] rounded-[2px] px-1 py-0.5 text-[11px]"
                        />
                      </th>
                    ))}
                    <th className="w-6 border-b border-[var(--border-hairline)]" />
                  </tr>
                </thead>
                <tbody>
                  {selectedElement.labels.map((lbl, rIdx) => (
                    <tr key={rIdx} className="border-t border-[var(--surface-subtle)]">
                      <td className="p-1">
                        <input
                          type="text"
                          data-testid={`chart-label-${rIdx}`}
                          value={lbl}
                          onChange={(e) => {
                            const nextLabels = selectedElement.labels.map((l, i) =>
                              i === rIdx ? e.target.value : l
                            );
                            onCommitElementChange(selectedElement.id, {
                              labels: nextLabels,
                            });
                          }}
                          className="w-20 border border-[var(--border-hairline)] rounded-[2px] px-1 py-0.5"
                        />
                      </td>
                      {selectedElement.series.map((s, sIdx) => (
                        <td key={sIdx} className="p-1">
                          <input
                            type="number"
                            data-testid={`chart-val-${rIdx}-${sIdx}`}
                            value={s.values[rIdx] ?? 0}
                            onChange={(e) => {
                              const num = Number(e.target.value) || 0;
                              const nextSeries = selectedElement.series.map(
                                (item, i) =>
                                  i === sIdx
                                    ? {
                                        ...item,
                                        values: item.values.map((v, vi) =>
                                          vi === rIdx ? num : v
                                        ),
                                      }
                                    : item
                              );
                              onCommitElementChange(selectedElement.id, {
                                series: nextSeries,
                              });
                            }}
                            className="w-16 font-mono border border-[var(--border-hairline)] rounded-[2px] px-1 py-0.5"
                          />
                        </td>
                      ))}
                      <td className="p-1 text-center">
                        {selectedElement.labels.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextLabels = selectedElement.labels.filter(
                                (_, i) => i !== rIdx
                              );
                              const nextSeries = selectedElement.series.map((s) => ({
                                ...s,
                                values: s.values.filter((_, i) => i !== rIdx),
                              }));
                              onCommitElementChange(selectedElement.id, {
                                labels: nextLabels,
                                series: nextSeries,
                              });
                            }}
                            aria-label="Удалить строку графика"
                            className="text-[var(--ink-secondary)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {firstSeries && selectedElement.series.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    series: selectedElement.series.slice(0, -1),
                  })
                }
                className="text-[11px] text-[var(--danger)] hover:underline cursor-pointer"
              >
                Удалить последнюю серию
              </button>
            )}
          </div>

          {commonActions}
        </div>
      );
    }

    if (selectedElement.type === "table") {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Структура таблицы
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    rows: [
                      ...selectedElement.rows,
                      selectedElement.headers.map(() => "Значение"),
                    ],
                  })
                }
                className="px-2 h-6 rounded-[3px] border border-[var(--border-hairline)] text-[11px] cursor-pointer"
              >
                + Строка
              </button>
              <button
                type="button"
                onClick={() =>
                  onCommitElementChange(selectedElement.id, {
                    headers: [
                      ...selectedElement.headers,
                      `Колонка ${selectedElement.headers.length + 1}`,
                    ],
                    rows: selectedElement.rows.map((r) => [...r, "—"]),
                  })
                }
                className="px-2 h-6 rounded-[3px] border border-[var(--border-hairline)] text-[11px] cursor-pointer"
              >
                + Колонка
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-[var(--ink-secondary)]">
                Шрифт ячеек
              </span>
              <span className="font-mono">{selectedElement.fontSize} px</span>
            </div>
            <input
              type="range"
              min={10}
              max={24}
              value={selectedElement.fontSize}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  fontSize: Number(e.target.value),
                })
              }
              className="w-full accent-[var(--accent)]"
            />
          </div>

          <p className="text-[11px] text-[var(--ink-secondary)]">
            Двойной клик по любой ячейке прямо на слайде позволяет изменить текст.
          </p>

          {selectedElement.rows.length > 1 && (
            <button
              type="button"
              onClick={() =>
                onCommitElementChange(selectedElement.id, {
                  rows: selectedElement.rows.slice(0, -1),
                })
              }
              className="text-xs text-[var(--danger)] hover:underline cursor-pointer"
            >
              Удалить последнюю строку
            </button>
          )}

          {commonActions}
        </div>
      );
    }

    if (selectedElement.type === "diagram") {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Тип схемы
            </label>
            <select
              value={selectedElement.diagramType}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  diagramType: e.target.value as DiagramType,
                })
              }
              className="w-full h-8 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs"
            >
              <option value="flow">Поток (слева направо)</option>
              <option value="process">Процесс по шагам</option>
              <option value="hierarchy">Иерархия</option>
              <option value="cycle">Цикл</option>
            </select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Узлы схемы ({selectedElement.nodes.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  const newId = createId("n");
                  const last = selectedElement.nodes[selectedElement.nodes.length - 1];
                  const color =
                    theme.palette.chartColors[
                      selectedElement.nodes.length % theme.palette.chartColors.length
                    ];
                  onCommitElementChange(selectedElement.id, {
                    nodes: [
                      ...selectedElement.nodes,
                      {
                        id: newId,
                        label: `Узел ${selectedElement.nodes.length + 1}`,
                        sublabel: "Описание",
                        color,
                      },
                    ],
                    edges: last
                      ? [...selectedElement.edges, { from: last.id, to: newId }]
                      : selectedElement.edges,
                  });
                }}
                className="px-2 h-6 rounded-[3px] border border-[var(--border-hairline)] text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus size={11} />
                <span>Узел</span>
              </button>
            </div>

            {selectedElement.nodes.map((node, idx) => (
              <div
                key={node.id}
                className="p-2 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)] space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={node.label}
                    onChange={(e) => {
                      const nodes = selectedElement.nodes.map((n, i) =>
                        i === idx ? { ...n, label: e.target.value } : n
                      );
                      onCommitElementChange(selectedElement.id, { nodes });
                    }}
                    className="flex-1 h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] bg-white text-xs"
                  />
                  {selectedElement.nodes.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const nodes = selectedElement.nodes.filter(
                          (n) => n.id !== node.id
                        );
                        const edges = selectedElement.edges.filter(
                          (ed) => ed.from !== node.id && ed.to !== node.id
                        );
                        onCommitElementChange(selectedElement.id, { nodes, edges });
                      }}
                      className="text-[var(--ink-secondary)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <Trash size={13} />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={node.sublabel ?? ""}
                  placeholder="Подпись узла"
                  onChange={(e) => {
                    const nodes = selectedElement.nodes.map((n, i) =>
                      i === idx ? { ...n, sublabel: e.target.value } : n
                    );
                    onCommitElementChange(selectedElement.id, { nodes });
                  }}
                  className="w-full h-7 px-2 rounded-[3px] border border-[var(--border-hairline)] bg-white text-[11px] text-[var(--ink-secondary)]"
                />
              </div>
            ))}
          </div>

          {commonActions}
        </div>
      );
    }

    if (selectedElement.type === "image") {
      return (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Заменить изображение
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    onCommitElementChange(selectedElement.id, {
                      src: reader.result,
                      alt: file.name,
                    });
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="text-xs w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Заполнение
            </label>
            <select
              value={selectedElement.fit}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  fit: e.target.value as "cover" | "contain",
                })
              }
              className="w-full h-8 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs"
            >
              <option value="cover">Обрезать по рамке (Cover)</option>
              <option value="contain">Вместить целиком (Contain)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Скругление ({selectedElement.borderRadius ?? 0} px)
            </label>
            <input
              type="range"
              min={0}
              max={32}
              value={selectedElement.borderRadius ?? 0}
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  borderRadius: Number(e.target.value),
                })
              }
              className="w-full accent-[var(--accent)]"
            />
          </div>
          {commonActions}
        </div>
      );
    }

    // Shape element
    return (
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
            Форма
          </label>
          <select
            value={selectedElement.shapeType}
            onChange={(e) =>
              onCommitElementChange(selectedElement.id, {
                shapeType: e.target.value as ShapeType,
              })
            }
            className="w-full h-8 px-2 rounded-[4px] border border-[var(--border-hairline)] bg-white text-xs"
          >
            <option value="rect">Прямоугольник</option>
            <option value="roundRect">Скруглённый блок</option>
            <option value="ellipse">Круг / Эллипс</option>
            <option value="line">Линия</option>
            <option value="arrow">Стрелка</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Заливка
            </label>
            <input
              type="color"
              value={
                selectedElement.fill === "transparent"
                  ? "#ffffff"
                  : selectedElement.fill
              }
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, { fill: e.target.value })
              }
              className="w-full h-8 rounded-[4px] border border-[var(--border-hairline)] cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
              Обводка
            </label>
            <input
              type="color"
              value={
                selectedElement.stroke === "transparent"
                  ? "#16181a"
                  : selectedElement.stroke
              }
              onChange={(e) =>
                onCommitElementChange(selectedElement.id, {
                  stroke: e.target.value,
                  strokeWidth: Math.max(1, selectedElement.strokeWidth),
                })
              }
              className="w-full h-8 rounded-[4px] border border-[var(--border-hairline)] cursor-pointer"
            />
          </div>
        </div>
        {commonActions}
      </div>
    );
  };

  const panelBody = (
    <div className="flex flex-col h-full bg-white border-l border-[var(--border-hairline)]">
      <div className="flex items-center justify-between px-2 pt-2 border-b border-[var(--border-hairline)]">
        <div className="flex items-center gap-1 flex-1">
          {(
            [
              { id: "properties", label: "Свойства" },
              { id: "ai", label: "AI-правки" },
              { id: "layout", label: "Макет и стиль" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "px-2.5 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap",
                tab === t.id
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Закрыть инспектор"
          className="xl:hidden h-7 w-7 inline-flex items-center justify-center text-[var(--ink-secondary)] cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === "properties" && renderElementProperties()}

        {tab === "ai" && (
          <AiAssistantPanel
            selectedElement={selectedElement}
            onRunCommand={onRunAiCommand}
            isRunning={aiRunning}
          />
        )}

        {tab === "layout" && (
          <div className="space-y-5">
            <div>
              <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-2">
                Композиция текущего слайда
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {LAYOUT_CATALOG.map((item) => {
                  const active = slide.layout === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeLayout(item.id)}
                      className={cn(
                        "text-left p-2 rounded-[4px] border text-xs transition-colors cursor-pointer",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                          : "border-[var(--border-hairline)] hover:bg-[var(--surface-canvas)] text-[var(--ink-primary)]"
                      )}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] space-y-3">
              <span className="block text-xs font-semibold text-[var(--ink-secondary)]">
                Стиль всей презентации
              </span>

              <div className="space-y-1.5">
                {allThemes.map((t) => {
                  const active = t.id === theme.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => onApplyTheme(t)}
                      className={cn(
                        "flex items-center justify-between gap-2 p-2 rounded-[4px] border cursor-pointer transition-colors",
                        active
                          ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                          : "border-[var(--border-hairline)] hover:bg-[var(--surface-canvas)]"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-7 h-5 rounded-[2px] border shrink-0 flex items-center justify-center text-[9px] font-bold"
                          style={{
                            backgroundColor: t.palette.bg,
                            borderColor: t.palette.border,
                            color: t.palette.ink,
                            fontFamily: getFontStack(t.typography.headingFont),
                          }}
                        >
                          Аа
                        </div>
                        <span className="text-xs font-medium text-[var(--ink-primary)] truncate">
                          {t.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {active && <Check size={14} className="text-[var(--accent)]" />}
                        {t.isCustom && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onDeleteCustomStyle(t.id);
                            }}
                            aria-label={`Удалить стиль ${t.name}`}
                            className="p-1 text-[var(--ink-secondary)] hover:text-[var(--danger)] cursor-pointer"
                          >
                            <Trash size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleStyleCreate} className="space-y-2 pt-2">
                <label
                  htmlFor="editor-custom-style-input"
                  className="block text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  Создать пользовательский стиль
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="editor-custom-style-input"
                    type="text"
                    value={stylePrompt}
                    onChange={(e) => setStylePrompt(e.target.value)}
                    placeholder="Например: тёплая бумага и изумрудный акцент"
                    className="flex-1 h-8 px-2.5 rounded-[4px] border border-[var(--border-hairline)] text-xs focus:outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={creatingStyle || !stylePrompt.trim()}
                    className="h-8 px-3 rounded-[4px] bg-[var(--accent)] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    {creatingStyle ? "…" : "Создать"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden xl:block w-80 shrink-0 h-full">
        {panelBody}
      </aside>
      {mobileOpen && (
        <div className="xl:hidden fixed inset-0 z-40 flex justify-end">
          <div
            className="flex-1 bg-black/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="w-80 max-w-[90vw] h-full shadow-xl">{panelBody}</div>
        </div>
      )}
    </>
  );
}
