"use client";

import React, { useState } from "react";
import { PaperPlaneRight } from "@phosphor-icons/react";
import { AiEditScope, SlideElement } from "@/types/presentation";
import { cn } from "@/lib/utils";

interface AiAssistantPanelProps {
  selectedElement: SlideElement | null;
  onRunCommand: (scope: AiEditScope, command: string) => Promise<void>;
  isRunning: boolean;
}

const QUICK_COMMANDS: { label: string; scope: AiEditScope; command: string }[] = [
  {
    label: "Сократить текст",
    scope: "slide",
    command: "Сократи формулировки и оставь главные тезисы",
  },
  {
    label: "Перевести на EN",
    scope: "slide",
    command: "Переведи текст слайда на английский язык",
  },
  {
    label: "Преобразовать в диаграмму",
    scope: "slide",
    command: "Преобразуй числовые данные слайда в диаграмму",
  },
  {
    label: "Разбить на 2 колонки",
    scope: "slide",
    command: "Измени структуру слайда на две колонки",
  },
  {
    label: "Добавить слайд с выводами",
    scope: "deck",
    command: "Добавь финальный слайд с ключевыми выводами",
  },
];

export function AiAssistantPanel({
  selectedElement,
  onRunCommand,
  isRunning,
}: AiAssistantPanelProps) {
  const [scope, setScope] = useState<AiEditScope>("slide");
  const [command, setCommand] = useState("");

  const effectiveScope: AiEditScope =
    scope === "element" && !selectedElement ? "slide" : scope;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = command.trim();
    if (!clean || isRunning) return;
    await onRunCommand(effectiveScope, clean);
    setCommand("");
  };

  return (
    <div className="space-y-4">
      <div>
        <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
          Область AI-правки
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-[4px] bg-[var(--surface-canvas)] border border-[var(--border-hairline)]">
          <button
            type="button"
            disabled={!selectedElement}
            onClick={() => setScope("element")}
            className={cn(
              "h-7 rounded-[3px] text-xs font-medium cursor-pointer disabled:opacity-40",
              effectiveScope === "element"
                ? "bg-white text-[var(--ink-primary)] shadow-xs"
                : "text-[var(--ink-secondary)]"
            )}
          >
            Блок
          </button>
          <button
            type="button"
            onClick={() => setScope("slide")}
            className={cn(
              "h-7 rounded-[3px] text-xs font-medium cursor-pointer",
              effectiveScope === "slide"
                ? "bg-white text-[var(--ink-primary)] shadow-xs"
                : "text-[var(--ink-secondary)]"
            )}
          >
            Слайд
          </button>
          <button
            type="button"
            onClick={() => setScope("deck")}
            className={cn(
              "h-7 rounded-[3px] text-xs font-medium cursor-pointer",
              effectiveScope === "deck"
                ? "bg-white text-[var(--ink-primary)] shadow-xs"
                : "text-[var(--ink-secondary)]"
            )}
          >
            Вся колода
          </button>
        </div>
        {!selectedElement && scope === "element" && (
          <p className="text-[11px] text-[var(--ink-secondary)] mt-1">
            Выберите элемент на слайде или используйте область «Слайд».
          </p>
        )}
      </div>

      <div>
        <span className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
          Быстрые команды
        </span>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_COMMANDS.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={isRunning}
              onClick={() => onRunCommand(q.scope, q.command)}
              className="px-2.5 py-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--accent-soft)] hover:border-[var(--accent)] text-xs text-[var(--ink-primary)] transition-colors cursor-pointer disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <label
          htmlFor="ai-command-input"
          className="block text-xs font-semibold text-[var(--ink-secondary)]"
        >
          Команда в свободной форме
        </label>
        <textarea
          id="ai-command-input"
          rows={4}
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          placeholder="Например: сделай тезисы короче и перестрой слайд в схему процесса"
          className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-white p-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] focus:outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={isRunning || !command.trim()}
          className="w-full h-9 rounded-[4px] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <PaperPlaneRight size={14} weight="bold" />
          <span>{isRunning ? "Подготовка варианта…" : "Подготовить правки"}</span>
        </button>
        <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
          Изменения не применяются автоматически — сначала откроется окно
          сравнения «До / После» для подтверждения.
        </p>
      </form>
    </div>
  );
}
