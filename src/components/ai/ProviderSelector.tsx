"use client";

import React, { useEffect, useState } from "react";
import { Cpu } from "@phosphor-icons/react";
import { AiProviderId } from "@/types/presentation";
import { getSettings, saveSettings } from "@/lib/storage/db";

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

  useEffect(() => {
    if (value !== undefined) return;
    getSettings().then((s) => setInternalValue(s.preferredProvider));
  }, [value]);

  const current = value ?? internalValue;

  const handleSelect = async (next: AiProviderId) => {
    if (value === undefined) {
      setInternalValue(next);
    }
    await saveSettings({ preferredProvider: next });
    onChange?.(next);
  };

  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
      <Cpu size={15} weight="regular" className="text-[var(--ink-secondary)] shrink-0" />
      {!compact && <span className="hidden md:inline">Модель:</span>}
      <select
        aria-label="Выбор AI-провайдера"
        value={current}
        onChange={(e) => handleSelect(e.target.value as AiProviderId)}
        className="h-8 rounded-[4px] border border-[var(--border-hairline)] bg-white px-2 text-xs font-medium text-[var(--ink-primary)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
      >
        <option value="auto">Авто (Gemini + Groq)</option>
        <option value="gemini">Gemini Hydrogen</option>
        <option value="groq">Groq 120B</option>
      </select>
    </label>
  );
}
