"use client";

import React, { useEffect, useState } from "react";
import { Cpu } from "@phosphor-icons/react";
import { AiProviderId } from "@/types/presentation";
import { getSettings, saveSettings } from "@/lib/storage/db";
import type { PublicAiStatus } from "@/lib/ai/config";

interface ProviderSelectorProps {
  value?: AiProviderId;
  onChange?: (next: AiProviderId) => void;
  compact?: boolean;
}

export function ProviderSelector({
  value,
  onChange,
  compact = false,
}: ProviderSelectorProps) {
  const [internalValue, setInternalValue] = useState<AiProviderId>("auto");
  const [aiStatus, setAiStatus] = useState<PublicAiStatus | null>(null);

  useEffect(() => {
    let active = true;
    if (value === undefined) {
      getSettings().then((s) => {
        if (active) setInternalValue(s.preferredProvider);
      });
    }
    fetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicAiStatus | null) => {
        if (active && data) setAiStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value]);

  const current = value ?? internalValue;

  const handleSelect = async (next: AiProviderId) => {
    if (value === undefined) {
      setInternalValue(next);
    }
    await saveSettings({ preferredProvider: next });
    onChange?.(next);
  };

  const tooltip = aiStatus
    ? `Gemini (${aiStatus.gemini.model}): ${
        aiStatus.gemini.configured ? "ключ задан" : "нет ключа"
      } | Groq (${aiStatus.groq.model}): ${
        aiStatus.groq.configured ? "ключ задан" : "нет ключа"
      }`
    : "Автопереключение между Gemini Hydrogen и Groq 120B";

  return (
    <label
      title={tooltip}
      className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]"
    >
      <Cpu size={15} weight="regular" className="text-[var(--ink-secondary)] shrink-0" />
      {!compact && <span className="hidden md:inline">Модель:</span>}
      <select
        aria-label="Выбор AI-провайдера"
        value={current}
        onChange={(e) => handleSelect(e.target.value as AiProviderId)}
        className="h-8 rounded-[4px] border border-[var(--border-hairline)] bg-white px-2 text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
      >
        <option value="auto">Авто (Gemini + Groq)</option>
        <option value="gemini">
          {aiStatus?.gemini.model || "Gemini Hydrogen"}
        </option>
        <option value="groq">Groq 120B</option>
      </select>
    </label>
  );
}
