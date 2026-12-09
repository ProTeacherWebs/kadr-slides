import {
  ChartElement,
  DiagramElement,
  ImageElement,
  PresentationTheme,
  Slide,
  SlideContentDraft,
  SlideElement,
  SlideLayoutId,
  TableElement,
  TextElement,
  TextRole,
} from "@/types/presentation";
import { createId } from "@/lib/utils";
import { fitTextElement } from "./overflow-engine";

export interface LayoutMeta {
  id: SlideLayoutId;
  name: string;
  description: string;
}

export const LAYOUT_CATALOG: LayoutMeta[] = [
  { id: "title", name: "Титульный слайд", description: "Крупный заголовок, подзаголовок и акцентная линия" },
  { id: "section", name: "Раздел", description: "Разделитель смысловых блоков с кратким тезисом" },
  { id: "two-column", name: "Две колонки", description: "Сбалансированное деление материала на два блока" },
  { id: "three-column", name: "Три колонки", description: "Три равнозначных блока с заголовками и пунктами" },
  { id: "big-metric", name: "Крупные цифры", description: "Выделение 1–3 ключевых показателей и пояснений" },
  { id: "quote", name: "Цитата", description: "Выразительное высказывание и указание автора" },
  { id: "comparison", name: "Сравнение", description: "Сопоставление двух подходов или сценариев" },
  { id: "timeline", name: "Таймлайн", description: "Последовательность этапов во времени" },
  { id: "chart-focus", name: "Диаграмма", description: "Интерактивный график с тезисами и выводами" },
  { id: "table-focus", name: "Таблица", description: "Структурированная таблица данных с заголовком" },
  { id: "diagram-flow", name: "Схема процесса", description: "Визуальная блок-схема из узлов и связей" },
  { id: "image-split", name: "Текст + Изображение", description: "Двухчастная композиция с визуальным акцентом" },
];

function makeText(
  theme: PresentationTheme,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    text: string;
    role: TextRole;
    fontSize?: number;
    fontWeight?: 400 | 500 | 600 | 700 | 800;
    align?: "left" | "center" | "right";
    color?: string;
    bullets?: boolean;
    italic?: boolean;
    backgroundColor?: string;
    borderColor?: string;
    borderRadius?: number;
    padding?: number;
    lineHeight?: number;
  }
): TextElement {
  const isHeading =
    opts.role === "title" ||
    opts.role === "heading" ||
    opts.role === "quote" ||
    opts.role === "metric";
  const defaultSize =
    opts.role === "title"
      ? theme.typography.titleSize
      : opts.role === "heading"
        ? theme.typography.headingSize
        : opts.role === "metric"
          ? 44
          : opts.role === "quote"
            ? 26
            : opts.role === "subtitle"
              ? 18
              : opts.role === "caption"
                ? 13
                : theme.typography.bodySize;

  const base: TextElement = {
    id: createId("el"),
    type: "text",
    role: opts.role,
    x: opts.x,
    y: opts.y,
    w: opts.w,
    h: opts.h,
    text: opts.text,
    fontFamily: isHeading ? theme.typography.headingFont : theme.typography.bodyFont,
    fontSize: opts.fontSize ?? defaultSize,
    fontWeight:
      opts.fontWeight ??
      (isHeading
        ? (theme.typography.headingWeight as 600 | 700 | 800)
        : 400),
    italic: opts.italic,
    color:
      opts.color ??
      (opts.role === "metric"
        ? theme.palette.accent
        : opts.role === "caption" || opts.role === "subtitle"
          ? theme.palette.inkMuted
          : theme.palette.ink),
    align: opts.align ?? "left",
    lineHeight: opts.lineHeight ?? (isHeading ? 1.18 : 1.42),
    bullets: opts.bullets,
    backgroundColor: opts.backgroundColor,
    borderColor: opts.borderColor,
    borderRadius: opts.borderRadius,
    padding: opts.padding ?? 8,
  };

  return fitTextElement(base).element;
}

function makeHeader(
  draft: SlideContentDraft,
  theme: PresentationTheme
): SlideElement[] {
  const els: SlideElement[] = [];
  let titleY = 42;
  if (draft.eyebrow) {
    els.push(
      makeText(theme, {
        x: 48,
        y: 36,
        w: 864,
        h: 26,
        text: draft.eyebrow,
        role: "caption",
        fontSize: 12,
        fontWeight: 600,
        color: theme.palette.accent,
        padding: 2,
      })
    );
    titleY = 60;
  }
  els.push(
    makeText(theme, {
      x: 48,
      y: titleY,
      w: 864,
      h: 56,
      text: draft.title || "Новый слайд",
      role: "heading",
      padding: 4,
    })
  );
  if (draft.subtitle) {
    els.push(
      makeText(theme, {
        x: 48,
        y: titleY + 54,
        w: 864,
        h: 32,
        text: draft.subtitle,
        role: "subtitle",
        fontSize: 15,
        padding: 4,
      })
    );
  }
  return els;
}

const DEFAULT_SVG_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="540" viewBox="0 0 800 540"><rect width="800" height="540" fill="#E8EAE5"/><rect x="48" y="48" width="704" height="444" rx="8" fill="#FFFFFF" stroke="#D8DCE0" stroke-width="2"/><circle cx="240" cy="210" r="56" fill="#DCE8DF"/><path d="M120 420 L310 250 L450 365 L560 280 L680 420 Z" fill="#CBD5C9"/><text x="400" y="468" font-family="Arial" font-size="20" text-anchor="middle" fill="#596066">Загрузите изображение в редакторе</text></svg>'
  );

export function buildSlideFromDraft(
  draft: SlideContentDraft,
  theme: PresentationTheme,
  slideIndex = 0
): Slide {
  const layout: SlideLayoutId = draft.layout || "two-column";
  const elements: SlideElement[] = [];
  const { palette, geometry } = theme;
  const contentTop = draft.subtitle ? 156 : draft.eyebrow ? 128 : 112;
  const contentBottom = 496;
  const contentHeight = contentBottom - contentTop;

  switch (layout) {
    case "title": {
      if (draft.eyebrow) {
        elements.push(
          makeText(theme, {
            x: 64,
            y: 120,
            w: 832,
            h: 30,
            text: draft.eyebrow,
            role: "caption",
            fontSize: 14,
            fontWeight: 600,
            color: palette.accent,
          })
        );
      }
      elements.push(
        makeText(theme, {
          x: 64,
          y: 162,
          w: 832,
          h: 138,
          text: draft.title || "Заголовок презентации",
          role: "title",
          fontSize: theme.typography.titleSize,
          lineHeight: 1.12,
        })
      );
      elements.push({
        id: createId("el"),
        type: "shape",
        shapeType: "rect",
        x: 64,
        y: 318,
        w: 112,
        h: 4,
        fill: palette.accent,
        stroke: "transparent",
        strokeWidth: 0,
      });
      elements.push(
        makeText(theme, {
          x: 64,
          y: 342,
          w: 760,
          h: 110,
          text:
            draft.subtitle ||
            draft.body ||
            (draft.bullets ?? []).join("\n") ||
            "Ключевая идея, контекст и структура выступления",
          role: "subtitle",
          fontSize: 19,
          lineHeight: 1.4,
        })
      );
      break;
    }

    case "section": {
      elements.push(
        makeText(theme, {
          x: 64,
          y: 130,
          w: 120,
          h: 58,
          text: String(slideIndex + 1).padStart(2, "0"),
          role: "metric",
          fontSize: 44,
        })
      );
      elements.push(
        makeText(theme, {
          x: 64,
          y: 202,
          w: 832,
          h: 110,
          text: draft.title || "Новый раздел",
          role: "title",
          fontSize: Math.max(32, theme.typography.titleSize - 6),
        })
      );
      if (draft.subtitle || draft.body) {
        elements.push(
          makeText(theme, {
            x: 64,
            y: 326,
            w: 740,
            h: 96,
            text: draft.subtitle || draft.body || "",
            role: "subtitle",
            fontSize: 18,
          })
        );
      }
      break;
    }

    case "two-column": {
      elements.push(...makeHeader(draft, theme));
      const cols = draft.columns && draft.columns.length >= 2
        ? draft.columns.slice(0, 2)
        : splitItemsIntoColumns(draft, 2);

      cols.forEach((col, i) => {
        const x = 48 + i * 444;
        const cardW = 420;
        elements.push(
          makeText(theme, {
            x,
            y: contentTop,
            w: cardW,
            h: 44,
            text: col.heading,
            role: "heading",
            fontSize: 20,
            color: palette.accent,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 10,
          })
        );
        elements.push(
          makeText(theme, {
            x,
            y: contentTop + 52,
            w: cardW,
            h: contentHeight - 52,
            text: col.items.join("\n"),
            role: "body",
            bullets: col.items.length > 1,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 14,
          })
        );
      });
      break;
    }

    case "three-column": {
      elements.push(...makeHeader(draft, theme));
      const cols = draft.columns && draft.columns.length >= 3
        ? draft.columns.slice(0, 3)
        : splitItemsIntoColumns(draft, 3);

      cols.forEach((col, i) => {
        const x = 48 + i * 294;
        const cardW = 276;
        elements.push(
          makeText(theme, {
            x,
            y: contentTop,
            w: cardW,
            h: 46,
            text: col.heading,
            role: "heading",
            fontSize: 18,
            color: palette.ink,
            backgroundColor: palette.surfaceAlt,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 10,
          })
        );
        elements.push(
          makeText(theme, {
            x,
            y: contentTop + 54,
            w: cardW,
            h: contentHeight - 54,
            text: col.items.join("\n"),
            role: "body",
            fontSize: Math.max(13, theme.typography.bodySize - 1),
            bullets: col.items.length > 1,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 12,
          })
        );
      });
      break;
    }

    case "big-metric": {
      elements.push(...makeHeader(draft, theme));
      const metrics =
        draft.metrics && draft.metrics.length > 0
          ? draft.metrics.slice(0, 3)
          : [
              { value: "94%", label: "Ключевой показатель выполнения" },
              { value: "2.4×", label: "Ускорение процесса" },
              { value: "120", label: "Целевой объём за период" },
            ];
      const count = metrics.length;
      const gap = 22;
      const cardW = Math.floor((864 - gap * (count - 1)) / count);
      const cardH = Math.min(250, contentHeight - 80);

      metrics.forEach((m, idx) => {
        const x = 48 + idx * (cardW + gap);
        elements.push({
          id: createId("el"),
          type: "shape",
          shapeType: "roundRect",
          x,
          y: contentTop,
          w: cardW,
          h: cardH,
          fill: palette.surface,
          stroke: palette.border,
          strokeWidth: geometry.borderWidth,
          borderRadius: geometry.cardRadius,
        });
        elements.push(
          makeText(theme, {
            x: x + 16,
            y: contentTop + 22,
            w: cardW - 32,
            h: 76,
            text: m.value,
            role: "metric",
            fontSize: count === 1 ? 64 : count === 2 ? 52 : 44,
            padding: 4,
          })
        );
        elements.push(
          makeText(theme, {
            x: x + 16,
            y: contentTop + 106,
            w: cardW - 32,
            h: cardH - 122,
            text: m.delta ? `${m.label}\n${m.delta}` : m.label,
            role: "body",
            fontSize: 15,
            padding: 4,
          })
        );
      });

      const summary = draft.body || (draft.bullets ?? []).join(" • ");
      if (summary) {
        elements.push(
          makeText(theme, {
            x: 48,
            y: contentTop + cardH + 18,
            w: 864,
            h: Math.max(54, contentBottom - (contentTop + cardH + 18)),
            text: summary,
            role: "body",
            fontSize: 15,
            color: palette.inkMuted,
          })
        );
      }
      break;
    }

    case "quote": {
      elements.push(...makeHeader(draft, theme));
      elements.push({
        id: createId("el"),
        type: "shape",
        shapeType: "rect",
        x: 64,
        y: contentTop + 14,
        w: 5,
        h: 220,
        fill: palette.accent,
        stroke: "transparent",
        strokeWidth: 0,
      });
      const quoteText =
        draft.quote?.text ||
        draft.body ||
        (draft.bullets ?? []).join(" ") ||
        "Сильная архитектура информации важнее количества декоративных деталей.";
      elements.push(
        makeText(theme, {
          x: 92,
          y: contentTop + 14,
          w: 792,
          h: 210,
          text: `«${quoteText.replace(/^[«"]|[»"]$/g, "")}»`,
          role: "quote",
          fontSize: 27,
          italic: true,
          lineHeight: 1.35,
        })
      );
      elements.push(
        makeText(theme, {
          x: 92,
          y: contentTop + 240,
          w: 792,
          h: 44,
          text: draft.quote?.author ? `— ${draft.quote.author}` : "— Позиция команды",
          role: "caption",
          fontSize: 16,
          fontWeight: 600,
          color: palette.accent,
        })
      );
      break;
    }

    case "comparison": {
      elements.push(...makeHeader(draft, theme));
      const cols = draft.columns && draft.columns.length >= 2
        ? draft.columns.slice(0, 2)
        : [
            {
              heading: "Текущее состояние",
              items: (draft.bullets ?? []).slice(0, 3).length
                ? (draft.bullets ?? []).slice(0, 3)
                : ["Ручная обработка данных", "Разрозненные документы"],
            },
            {
              heading: "Целевой подход",
              items: (draft.bullets ?? []).slice(3, 6).length
                ? (draft.bullets ?? []).slice(3, 6)
                : ["Автоматическая структура", "Единый стандарт качества"],
            },
          ];

      cols.forEach((col, i) => {
        const x = 48 + i * 444;
        const isRight = i === 1;
        elements.push(
          makeText(theme, {
            x,
            y: contentTop,
            w: 420,
            h: 48,
            text: col.heading,
            role: "heading",
            fontSize: 19,
            color: isRight ? "#FFFFFF" : palette.ink,
            backgroundColor: isRight ? palette.accent : palette.surfaceAlt,
            borderColor: isRight ? palette.accent : palette.border,
            borderRadius: geometry.cardRadius,
            padding: 12,
          })
        );
        elements.push(
          makeText(theme, {
            x,
            y: contentTop + 56,
            w: 420,
            h: contentHeight - 56,
            text: col.items.join("\n"),
            role: "body",
            bullets: true,
            backgroundColor: palette.surface,
            borderColor: isRight ? palette.accent : palette.border,
            borderRadius: geometry.cardRadius,
            padding: 14,
          })
        );
      });
      break;
    }

    case "timeline": {
      elements.push(...makeHeader(draft, theme));
      const steps =
        draft.timelineSteps && draft.timelineSteps.length > 0
          ? draft.timelineSteps.slice(0, 4)
          : (draft.bullets && draft.bullets.length > 0
              ? draft.bullets.slice(0, 4).map((b, idx) => ({
                  period: `Этап ${idx + 1}`,
                  title: b.slice(0, 38),
                  detail: b,
                }))
              : [
                  { period: "Этап 1", title: "Анализ", detail: "Сбор вводных данных и целей" },
                  { period: "Этап 2", title: "Проектирование", detail: "Проработка архитектуры" },
                  { period: "Этап 3", title: "Запуск", detail: "Пилот и проверка метрик" },
                ]);

      const count = steps.length;
      const gap = 18;
      const cardW = Math.floor((864 - gap * (count - 1)) / count);
      const lineY = contentTop + 34;

      elements.push({
        id: createId("el"),
        type: "shape",
        shapeType: "line",
        x: 48,
        y: lineY,
        w: 864,
        h: 3,
        fill: palette.border,
        stroke: palette.border,
        strokeWidth: 2,
      });

      steps.forEach((step, idx) => {
        const x = 48 + idx * (cardW + gap);
        elements.push(
          makeText(theme, {
            x,
            y: contentTop,
            w: cardW,
            h: 28,
            text: step.period,
            role: "caption",
            fontSize: 13,
            fontWeight: 700,
            color: palette.accent,
            padding: 2,
          })
        );
        elements.push({
          id: createId("el"),
          type: "shape",
          shapeType: "ellipse",
          x: x + 8,
          y: lineY - 7,
          w: 14,
          h: 14,
          fill: palette.accent,
          stroke: palette.bg,
          strokeWidth: 2,
        });
        elements.push(
          makeText(theme, {
            x,
            y: lineY + 18,
            w: cardW,
            h: 52,
            text: step.title,
            role: "heading",
            fontSize: 17,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 10,
          })
        );
        elements.push(
          makeText(theme, {
            x,
            y: lineY + 76,
            w: cardW,
            h: contentBottom - (lineY + 76),
            text: step.detail,
            role: "body",
            fontSize: 14,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 10,
          })
        );
      });
      break;
    }

    case "chart-focus": {
      elements.push(...makeHeader(draft, theme));
      const chartData = draft.chart ?? {
        chartType: "bar",
        title: "Динамика показателей",
        labels: ["Q1", "Q2", "Q3", "Q4"],
        series: [
          { name: "Факт", values: [24, 38, 52, 68], color: palette.chartColors[0] },
          { name: "План", values: [20, 35, 48, 60], color: palette.chartColors[1] },
        ],
      };

      const hasSideNotes = Boolean(draft.body || (draft.bullets && draft.bullets.length > 0));
      const chartW = hasSideNotes ? 560 : 864;

      const chartEl: ChartElement = {
        id: createId("el"),
        type: "chart",
        x: 48,
        y: contentTop,
        w: chartW,
        h: contentHeight,
        chartType: chartData.chartType,
        title: chartData.title,
        labels: chartData.labels,
        series: chartData.series.map((s, idx) => ({
          ...s,
          color: s.color || palette.chartColors[idx % palette.chartColors.length],
        })),
        showLegend: true,
        showValues: true,
      };
      elements.push(chartEl);

      if (hasSideNotes) {
        elements.push(
          makeText(theme, {
            x: 628,
            y: contentTop,
            w: 284,
            h: contentHeight,
            text: draft.body || (draft.bullets ?? []).join("\n"),
            role: "body",
            bullets: Boolean(draft.bullets && draft.bullets.length > 1),
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderRadius: geometry.cardRadius,
            padding: 14,
          })
        );
      }
      break;
    }

    case "table-focus": {
      elements.push(...makeHeader(draft, theme));
      const tbl = draft.table ?? {
        headers: ["Параметр", "Текущее", "Целевое"],
        rows: [
          ["Скорость подготовки", "4 часа", "15 минут"],
          ["Потери форматирования", "Высокие", "Нулевые"],
          ["Поддержка кириллицы", "Частичная", "Полная"],
        ],
      };
      const tableEl: TableElement = {
        id: createId("el"),
        type: "table",
        x: 48,
        y: contentTop,
        w: 864,
        h: Math.min(contentHeight, 56 + tbl.rows.length * 46),
        headers: tbl.headers,
        rows: tbl.rows,
        headerBg: palette.accent,
        headerColor: "#FFFFFF",
        cellBg: palette.surface,
        altRowBg: palette.surfaceAlt,
        textColor: palette.ink,
        borderColor: palette.border,
        fontSize: 14,
      };
      elements.push(tableEl);
      break;
    }

    case "diagram-flow": {
      elements.push(...makeHeader(draft, theme));
      const diag = draft.diagram ?? {
        diagramType: "flow",
        title: draft.title,
        nodes: [
          { id: "n1", label: "Источник", sublabel: "Промпт или документ", color: palette.chartColors[0] },
          { id: "n2", label: "Структура", sublabel: "Раскадровка AI", color: palette.chartColors[1] },
          { id: "n3", label: "Редактор", sublabel: "Тонкая правка", color: palette.chartColors[2] },
          { id: "n4", label: "Экспорт", sublabel: "PDF и PPTX", color: palette.chartColors[3] },
        ],
        edges: [
          { from: "n1", to: "n2" },
          { from: "n2", to: "n3" },
          { from: "n3", to: "n4" },
        ],
      };
      const diagramEl: DiagramElement = {
        id: createId("el"),
        type: "diagram",
        x: 48,
        y: contentTop,
        w: 864,
        h: contentHeight,
        diagramType: diag.diagramType,
        title: diag.title,
        nodes: diag.nodes.map((n, idx) => ({
          ...n,
          color: n.color || palette.chartColors[idx % palette.chartColors.length],
        })),
        edges: diag.edges,
      };
      elements.push(diagramEl);
      break;
    }

    case "image-split": {
      elements.push(...makeHeader(draft, theme));
      elements.push(
        makeText(theme, {
          x: 48,
          y: contentTop,
          w: 440,
          h: contentHeight,
          text:
            draft.body ||
            (draft.bullets ?? []).join("\n") ||
            "Основной текст и пояснения к иллюстрации.",
          role: "body",
          bullets: Boolean(draft.bullets && draft.bullets.length > 1),
          backgroundColor: palette.surface,
          borderColor: palette.border,
          borderRadius: geometry.cardRadius,
          padding: 16,
        })
      );
      const imageEl: ImageElement = {
        id: createId("el"),
        type: "image",
        x: 512,
        y: contentTop,
        w: 400,
        h: contentHeight,
        src: draft.image?.src || DEFAULT_SVG_PLACEHOLDER,
        alt: draft.image?.alt || draft.title || "Иллюстрация",
        fit: "cover",
        borderRadius: geometry.elementRadius,
      };
      elements.push(imageEl);
      break;
    }

    case "freeform":
    default: {
      elements.push(...makeHeader(draft, theme));
      elements.push(
        makeText(theme, {
          x: 48,
          y: contentTop,
          w: 864,
          h: contentHeight,
          text:
            draft.body ||
            (draft.bullets ?? []).join("\n") ||
            "Содержимое слайда",
          role: "body",
          bullets: Boolean(draft.bullets && draft.bullets.length > 1),
        })
      );
      break;
    }
  }

  return {
    id: createId("slide"),
    layout,
    title: draft.title || "Новый слайд",
    notes: draft.notes,
    elements,
  };
}

function splitItemsIntoColumns(
  draft: SlideContentDraft,
  numCols: 2 | 3
): { heading: string; items: string[] }[] {
  const sourceItems =
    draft.bullets && draft.bullets.length > 0
      ? draft.bullets
      : draft.body
        ? draft.body
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
        : ["Ключевой тезис", "Подтверждающий аргумент", "Ожидаемый результат"];

  const chunkSize = Math.max(1, Math.ceil(sourceItems.length / numCols));
  const cols: { heading: string; items: string[] }[] = [];
  for (let i = 0; i < numCols; i++) {
    const slice = sourceItems.slice(i * chunkSize, (i + 1) * chunkSize);
    cols.push({
      heading: `Блок ${i + 1}`,
      items: slice.length > 0 ? slice : ["Дополнительный тезис"],
    });
  }
  return cols;
}

export function extractDraftFromSlide(slide: Slide): SlideContentDraft {
  const textEls = slide.elements.filter(
    (el): el is TextElement => el.type === "text"
  );
  const titleEl =
    textEls.find((t) => t.role === "title" || t.role === "heading") ?? textEls[0];
  const subtitleEl = textEls.find((t) => t.role === "subtitle");
  const eyebrowEl = textEls.find((t) => t.role === "caption");
  const bodyEls = textEls.filter(
    (t) =>
      t !== titleEl &&
      t !== subtitleEl &&
      t !== eyebrowEl &&
      t.role !== "metric"
  );
  const metricEls = textEls.filter((t) => t.role === "metric");
  const chartEl = slide.elements.find((el): el is ChartElement => el.type === "chart");
  const tableEl = slide.elements.find((el): el is TableElement => el.type === "table");
  const diagramEl = slide.elements.find((el): el is DiagramElement => el.type === "diagram");
  const imageEl = slide.elements.find((el): el is ImageElement => el.type === "image");

  const combinedBullets = bodyEls
    .flatMap((b) => b.text.split(/\r?\n/))
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    layout: slide.layout,
    title: titleEl?.text || slide.title,
    subtitle: subtitleEl?.text,
    eyebrow: eyebrowEl?.text,
    body: bodyEls.map((b) => b.text).join("\n"),
    bullets: combinedBullets,
    metrics:
      metricEls.length > 0
        ? metricEls.map((m, idx) => ({
            value: m.text,
            label: bodyEls[idx]?.text || "Показатель",
          }))
        : undefined,
    chart: chartEl
      ? {
          chartType: chartEl.chartType,
          title: chartEl.title,
          labels: chartEl.labels,
          series: chartEl.series,
        }
      : undefined,
    table: tableEl
      ? {
          headers: tableEl.headers,
          rows: tableEl.rows,
        }
      : undefined,
    diagram: diagramEl
      ? {
          diagramType: diagramEl.diagramType,
          title: diagramEl.title,
          nodes: diagramEl.nodes,
          edges: diagramEl.edges,
        }
      : undefined,
    image: imageEl ? { src: imageEl.src, alt: imageEl.alt } : undefined,
    notes: slide.notes,
  };
}

export function reflowSlideToLayout(
  slide: Slide,
  newLayout: SlideLayoutId,
  theme: PresentationTheme,
  index = 0
): Slide {
  const draft = extractDraftFromSlide(slide);
  draft.layout = newLayout;
  const rebuilt = buildSlideFromDraft(draft, theme, index);
  return {
    ...rebuilt,
    id: slide.id,
    notes: slide.notes,
  };
}

export function createBlankSlide(
  layout: SlideLayoutId,
  theme: PresentationTheme,
  index: number
): Slide {
  return buildSlideFromDraft(
    {
      layout,
      title: `Слайд ${index + 1}`,
      bullets: ["Первый ключевой тезис", "Второй ключевой тезис"],
    },
    theme,
    index
  );
}
