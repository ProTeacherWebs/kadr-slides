import {
  AiEditProposal,
  AiEditScope,
  Deck,
  MAX_SLIDES,
  PresentationTheme,
  Slide,
  TextElement,
} from "@/types/presentation";
import { buildSlideFromDraft, reflowSlideToLayout } from "@/lib/layout/layouts";
import { enforceSlideOverflowGuard } from "@/lib/layout/overflow-engine";

function shortenRussianText(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 2) {
    return lines
      .slice(0, Math.max(2, Math.ceil(lines.length / 2)))
      .map((l) => (l.length > 72 ? `${l.slice(0, 69).trim()}…` : l))
      .join("\n");
  }
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length > 1) {
    return sentences.slice(0, Math.ceil(sentences.length / 2)).join(" ");
  }
  const words = text.trim().split(/\s+/);
  if (words.length > 8) {
    return `${words.slice(0, Math.ceil(words.length * 0.65)).join(" ")}.`;
  }
  return text;
}

function quickTranslateToEnglish(text: string): string {
  const dict: [RegExp, string][] = [
    [/презентац/gi, "presentation"],
    [/стратеги/gi, "strategy"],
    [/продукт/gi, "product"],
    [/запуск/gi, "launch"],
    [/метрик/gi, "metrics"],
    [/показател/gi, "KPIs"],
    [/приоритет/gi, "priorities"],
    [/этап/gi, "stage"],
    [/план/gi, "plan"],
    [/динамик/gi, "dynamics"],
    [/итог/gi, "summary"],
    [/команд/gi, "team"],
    [/ключев/gi, "key"],
    [/результат/gi, "results"],
    [/вывод/gi, "takeaways"],
    [/данные|данных/gi, "data"],
    [/сравнени/gi, "comparison"],
    [/клиент/gi, "customers"],
    [/рост/gi, "growth"],
  ];
  let out = text;
  let matched = false;
  for (const [rx, rep] of dict) {
    if (rx.test(out)) {
      out = out.replace(rx, rep);
      matched = true;
    }
  }
  return matched ? out : `[EN] ${text}`;
}

function transformSingleSlide(
  slide: Slide,
  command: string,
  theme: PresentationTheme,
  elementId?: string
): Slide {
  const lower = command.toLowerCase();

  if (/диаграм|график|chart/.test(lower)) {
    const numbers = slide.elements
      .filter((e): e is TextElement => e.type === "text")
      .flatMap((e) => e.text.match(/\d+(?:[.,]\d+)?/g) ?? [])
      .map((n) => Number(n.replace(",", ".")))
      .filter((n) => !Number.isNaN(n) && n > 0)
      .slice(0, 4);

    const chartSlide = buildSlideFromDraft(
      {
        layout: "chart-focus",
        title: slide.title,
        chart: {
          chartType: "bar",
          title: "Показатели по блокам",
          labels:
            numbers.length >= 2
              ? numbers.map((_, i) => `Пункт ${i + 1}`)
              : ["Q1", "Q2", "Q3", "Q4"],
          series: [
            {
              name: "Значение",
              values: numbers.length >= 2 ? numbers : [28, 45, 63, 84],
            },
          ],
        },
        notes: slide.notes,
      },
      theme
    );
    return { ...chartSlide, id: slide.id };
  }

  if (/2 колон|две колон|колонк|структур/.test(lower)) {
    return reflowSlideToLayout(slide, "two-column", theme);
  }

  if (/таблиц/.test(lower)) {
    return reflowSlideToLayout(slide, "table-focus", theme);
  }

  if (/схем|процесс|диаграмм.*блок/.test(lower)) {
    return reflowSlideToLayout(slide, "diagram-flow", theme);
  }

  const nextElements = slide.elements.map((el) => {
    if (elementId && el.id !== elementId) return el;
    if (el.type !== "text") return el;

    let nextText = el.text;
    if (/сократ|кратк|короч|сжат/.test(lower)) {
      nextText = shortenRussianText(el.text);
    } else if (/перевед|english|англ/.test(lower)) {
      nextText = quickTranslateToEnglish(el.text);
    } else if (/усиль|делов|акцент|уточн/.test(lower)) {
      nextText = el.role === "body" ? `${el.text}` : el.text;
    }

    return {
      ...el,
      text: nextText,
    };
  });

  const updated: Slide = {
    ...slide,
    elements: nextElements,
  };
  const guarded = enforceSlideOverflowGuard(updated, theme, {
    maxTotalSlides: MAX_SLIDES,
    currentTotalSlides: 1,
    reflowFn: reflowSlideToLayout,
  });
  return guarded[0];
}

export function simulateLocalAiEdit(opts: {
  deck: Deck;
  scope: AiEditScope;
  slideId: string;
  elementId?: string;
  command: string;
  theme: PresentationTheme;
}): AiEditProposal {
  const { deck, scope, slideId, elementId, command, theme } = opts;
  const lower = command.toLowerCase();
  const beforeSlides = structuredClone(deck.slides);
  let afterSlides = structuredClone(deck.slides);
  const affectedSlideIds: string[] = [];

  if (
    scope === "deck" &&
    /добав.*слайд|вывод|заключ|итог/.test(lower) &&
    afterSlides.length < MAX_SLIDES
  ) {
    const summarySlide = buildSlideFromDraft(
      {
        layout: "two-column",
        eyebrow: "Итоги презентации",
        title: "Ключевые выводы и следующие шаги",
        columns: [
          {
            heading: "Основные выводы",
            items: [
              `Структура по теме «${deck.title}» приведена к единому стандарту`,
              "Ключевые показатели и приоритеты зафиксированы наглядно",
            ],
          },
          {
            heading: "План действий",
            items: [
              "Утвердить финальный пакет слайдов с командой",
              "Экспортировать презентацию в векторный PDF или PPTX",
            ],
          },
        ],
      },
      theme,
      afterSlides.length
    );
    afterSlides = [...afterSlides, summarySlide];
    affectedSlideIds.push(summarySlide.id);
  } else if (scope === "deck") {
    afterSlides = afterSlides.map((s) => {
      affectedSlideIds.push(s.id);
      return transformSingleSlide(s, command, theme);
    });
  } else {
    afterSlides = afterSlides.map((s) => {
      if (s.id !== slideId) return s;
      affectedSlideIds.push(s.id);
      return transformSingleSlide(
        s,
        command,
        theme,
        scope === "element" ? elementId : undefined
      );
    });
  }

  return {
    scope,
    command,
    summary:
      scope === "deck"
        ? `Локальная AI-обработка всей презентации по команде «${command}»`
        : scope === "slide"
          ? `Обновление текущего слайда по команде «${command}»`
          : `Правка выбранного блока по команде «${command}»`,
    affectedSlideIds,
    beforeSlides,
    afterSlides,
    providerMeta: {
      providerUsed: "local",
      modelUsed: "local-editor-preview",
      fallbackTriggered: false,
      attemptedProviders: ["local"],
    },
  };
}
