import { z } from "zod";
import {
  AiEditScope,
  Deck,
  GenerationMode,
  MAX_SLIDES,
  MIN_SLIDES,
  PresentationTheme,
  SlideContentDraft,
  SlideLayoutId,
} from "@/types/presentation";
import { AVAILABLE_FONT_NAMES, BUILTIN_THEMES } from "@/lib/themes/presets";
import { clamp, createId } from "@/lib/utils";

const VALID_LAYOUTS: SlideLayoutId[] = [
  "title",
  "section",
  "two-column",
  "three-column",
  "big-metric",
  "quote",
  "comparison",
  "timeline",
  "chart-focus",
  "table-focus",
  "diagram-flow",
  "image-split",
  "freeform",
];

const SlideDraftSchema = z.object({
  layout: z.string().optional(),
  title: z.string().min(1).default("Слайд"),
  subtitle: z.string().optional(),
  eyebrow: z.string().optional(),
  body: z.string().optional(),
  bullets: z.array(z.string()).optional(),
  columns: z
    .array(
      z.object({
        heading: z.string(),
        items: z.array(z.string()),
      })
    )
    .optional(),
  metrics: z
    .array(
      z.object({
        value: z.string(),
        label: z.string(),
        delta: z.string().optional(),
      })
    )
    .optional(),
  quote: z
    .object({
      text: z.string(),
      author: z.string().default("Автор"),
    })
    .optional(),
  timelineSteps: z
    .array(
      z.object({
        period: z.string(),
        title: z.string(),
        detail: z.string(),
      })
    )
    .optional(),
  table: z
    .object({
      headers: z.array(z.string()).min(1),
      rows: z.array(z.array(z.string())),
    })
    .optional(),
  chart: z
    .object({
      chartType: z.enum(["bar", "line", "area", "pie", "donut"]).default("bar"),
      title: z.string().default("Диаграмма"),
      labels: z.array(z.string()).min(1),
      series: z
        .array(
          z.object({
            name: z.string(),
            values: z.array(z.coerce.number()),
          })
        )
        .min(1),
    })
    .optional(),
  diagram: z
    .object({
      diagramType: z
        .enum(["flow", "process", "hierarchy", "cycle"])
        .default("flow"),
      title: z.string().optional(),
      nodes: z
        .array(
          z.object({
            id: z.string(),
            label: z.string(),
            sublabel: z.string().optional(),
          })
        )
        .min(2),
      edges: z
        .array(
          z.object({
            from: z.string(),
            to: z.string(),
            label: z.string().optional(),
          })
        )
        .default([]),
    })
    .optional(),
  notes: z.string().optional(),
});

function normalizeLayout(raw?: string): SlideLayoutId {
  if (raw && VALID_LAYOUTS.includes(raw as SlideLayoutId)) {
    return raw as SlideLayoutId;
  }
  return "two-column";
}

function toSlideContentDraft(
  parsed: z.infer<typeof SlideDraftSchema>
): SlideContentDraft {
  return {
    layout: normalizeLayout(parsed.layout),
    title: parsed.title,
    subtitle: parsed.subtitle,
    eyebrow: parsed.eyebrow,
    body: parsed.body,
    bullets: parsed.bullets,
    columns: parsed.columns,
    metrics: parsed.metrics,
    quote: parsed.quote,
    timelineSteps: parsed.timelineSteps,
    table: parsed.table,
    chart: parsed.chart,
    diagram: parsed.diagram,
    notes: parsed.notes,
  };
}

const GeneratedDeckSchema = z.object({
  title: z.string().min(1).default("Новая презентация"),
  slides: z.array(SlideDraftSchema).min(1),
});

export function parseGeneratedDeckResponse(raw: unknown): {
  title: string;
  slides: SlideContentDraft[];
} {
  const parsed = GeneratedDeckSchema.parse(raw);
  return {
    title: parsed.title,
    slides: parsed.slides.map(toSlideContentDraft),
  };
}

const AiEditResponseSchema = z.object({
  summary: z.string().default("Обновление по команде пользователя"),
  mode: z.enum(["replace_slides", "append_slide"]).default("replace_slides"),
  slides: z
    .array(
      z.object({
        targetSlideId: z.string().optional(),
        textPatches: z.record(z.string(), z.string()).optional(),
        draft: SlideDraftSchema.optional(),
      })
    )
    .min(1),
});

export type ParsedAiEditResponse = {
  summary: string;
  mode: "replace_slides" | "append_slide";
  slides: {
    targetSlideId?: string;
    textPatches?: Record<string, string>;
    draft?: SlideContentDraft;
  }[];
};

export function parseAiEditResponse(raw: unknown): ParsedAiEditResponse {
  const parsed = AiEditResponseSchema.parse(raw);
  return {
    summary: parsed.summary,
    mode: parsed.mode,
    slides: parsed.slides.map((item) => ({
      targetSlideId: item.targetSlideId,
      textPatches: item.textPatches,
      draft: item.draft ? toSlideContentDraft(item.draft) : undefined,
    })),
  };
}

const HexColor = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/)
  .catch("#1A56DB");

const GeneratedStyleSchema = z.object({
  name: z.string().min(1).max(40),
  description: z.string().min(1).max(160),
  palette: z.object({
    bg: HexColor,
    surface: HexColor,
    surfaceAlt: HexColor,
    ink: HexColor,
    inkMuted: HexColor,
    accent: HexColor,
    accentSoft: HexColor,
    border: HexColor,
    chartColors: z.array(HexColor).min(3).max(6),
  }),
  typography: z.object({
    headingFont: z.string(),
    bodyFont: z.string(),
    headingWeight: z.coerce.number().min(500).max(800).default(700),
    titleSize: z.coerce.number().min(32).max(54).default(42),
    headingSize: z.coerce.number().min(22).max(36).default(28),
    bodySize: z.coerce.number().min(13).max(18).default(16),
    pdfFontRole: z.enum(["sans", "serif", "mono"]).default("sans"),
  }),
  geometry: z.object({
    cardRadius: z.coerce.number().min(0).max(18).default(6),
    elementRadius: z.coerce.number().min(0).max(16).default(6),
    borderWidth: z.coerce.number().min(1).max(2).default(1),
    shadowStyle: z.enum(["none", "subtle", "crisp"]).default("none"),
  }),
  motif: z
    .enum([
      "editorial-rule",
      "swiss-bar",
      "midnight-frame",
      "botanical-band",
      "blueprint-grid",
    ])
    .default("editorial-rule"),
});

export function parseGeneratedStyleResponse(raw: unknown): PresentationTheme {
  const parsed = GeneratedStyleSchema.parse(raw);
  const fallback = BUILTIN_THEMES[0];
  const headingFont = AVAILABLE_FONT_NAMES.includes(parsed.typography.headingFont)
    ? parsed.typography.headingFont
    : fallback.typography.headingFont;
  const bodyFont = AVAILABLE_FONT_NAMES.includes(parsed.typography.bodyFont)
    ? parsed.typography.bodyFont
    : fallback.typography.bodyFont;

  return {
    id: createId("style"),
    name: parsed.name,
    description: parsed.description,
    isCustom: true,
    palette: {
      ...parsed.palette,
      chartColors: parsed.palette.chartColors,
    },
    typography: {
      headingFont,
      bodyFont,
      monoFont: "IBM Plex Mono",
      headingWeight: parsed.typography.headingWeight,
      titleSize: parsed.typography.titleSize,
      headingSize: parsed.typography.headingSize,
      bodySize: parsed.typography.bodySize,
      pdfFontRole: parsed.typography.pdfFontRole,
    },
    geometry: parsed.geometry,
    motif: parsed.motif,
  };
}

export function buildGenerationPrompts(opts: {
  topic: string;
  sourceText: string;
  slideCount: number;
  mode: GenerationMode;
}): { systemPrompt: string; userPrompt: string } {
  const count = clamp(opts.slideCount, MIN_SLIDES, MAX_SLIDES);
  const modeRule =
    opts.mode === "preserve"
      ? "РЕЖИМ СОХРАНЕНИЯ ФОРМУЛИРОВОК: строго сохраняй исходные формулировки, факты и числа пользователя без переписывания, распределяя их по слайдам и макетам."
      : "РЕЖИМ AI-ПЕРЕРАБОТКИ: структурируй материал, формулируй чёткие заголовки и тезисы, выделяй ключевые цифры (big-metric), сравнения (comparison), графики (chart-focus), таблицы (table-focus) и схемы (diagram-flow).";

  const systemPrompt = `Ты — ведущий архитектор презентаций на русском языке. Возвращай ТОЛЬКО валидный JSON без пояснений.
${modeRule}
Чередуй макеты: title (первый слайд), two-column, three-column, big-metric, quote, comparison, timeline, chart-focus, table-focus, diagram-flow, section.
Избегай нейрослопа и канцелярита. Слайды должны быть лаконичными, чтобы текст не переполнял блоки.

Схема JSON:
{
  "title": "Название презентации",
  "slides": [
    {
      "layout": "title | section | two-column | three-column | big-metric | quote | comparison | timeline | chart-focus | table-focus | diagram-flow",
      "eyebrow": "опционально",
      "title": "Заголовок слайда",
      "subtitle": "опционально",
      "body": "опционально",
      "bullets": ["тезис 1", "тезис 2"],
      "columns": [{"heading": "...", "items": ["..."]}],
      "metrics": [{"value": "85%", "label": "..."}],
      "quote": {"text": "...", "author": "..."},
      "timelineSteps": [{"period": "...", "title": "...", "detail": "..."}],
      "table": {"headers": ["..."], "rows": [["..."]]},
      "chart": {"chartType": "bar|line|area|pie|donut", "title": "...", "labels": ["Q1","Q2"], "series": [{"name": "...", "values": [10,20]}]},
      "diagram": {"diagramType": "flow|process|hierarchy|cycle", "nodes": [{"id":"n1","label":"...","sublabel":"..."}], "edges": [{"from":"n1","to":"n2"}]},
      "notes": "краткие заметки спикера"
    }
  ]
}`;

  const userPrompt = `Создай презентацию ровно из ${count} слайдов.
Тема: ${opts.topic || "Презентация по материалам"}
${opts.sourceText ? `Исходный текст:\n${opts.sourceText.slice(0, 18000)}` : ""}`;

  return { systemPrompt, userPrompt };
}

export function buildEditPrompts(opts: {
  deck: Deck;
  scope: AiEditScope;
  slideId: string;
  elementId?: string;
  command: string;
}): { systemPrompt: string; userPrompt: string } {
  const targetSlides =
    opts.scope === "deck"
      ? opts.deck.slides
      : opts.deck.slides.filter((s) => s.id === opts.slideId);

  const compactContext = targetSlides.map((s) => ({
    slideId: s.id,
    layout: s.layout,
    title: s.title,
    elements: s.elements
      .filter((el) => !opts.elementId || opts.scope !== "element" || el.id === opts.elementId)
      .map((el) =>
        el.type === "text"
          ? { id: el.id, type: el.type, role: el.role, text: el.text }
          : el.type === "chart"
            ? { id: el.id, type: el.type, chartType: el.chartType, title: el.title, labels: el.labels, series: el.series }
            : el.type === "table"
              ? { id: el.id, type: el.type, headers: el.headers, rows: el.rows }
              : { id: el.id, type: el.type }
      ),
  }));

  const systemPrompt = `Ты — точный AI-редактор презентаций. Отвечай ТОЛЬКО валидным JSON.
Для правок текста используй "textPatches": {"<elementId>": "новый текст"}.
Если пользователь просит сменить структуру/макет (в диаграмму, в 2 колонки, таблицу, схему) — верни "draft" в формате SlideContentDraft с нужным layout.
Если пользователь просит добавить новый слайд — верни "mode": "append_slide" и "draft" нового слайда.

Формат JSON:
{
  "summary": "Краткое описание внесённых изменений на русском",
  "mode": "replace_slides | append_slide",
  "slides": [
    {
      "targetSlideId": "id существующего слайда",
      "textPatches": { "el_xxx": "обновлённый текст" },
      "draft": { "layout": "...", "title": "...", ... }
    }
  ]
}`;

  const userPrompt = `Область правки: ${opts.scope}
Команда пользователя: ${opts.command}
Название презентации: ${opts.deck.title}
Целевые слайды (JSON):
${JSON.stringify(compactContext)}`;

  return { systemPrompt, userPrompt };
}

export function buildStylePrompts(prompt: string): {
  systemPrompt: string;
  userPrompt: string;
} {
  const systemPrompt = `Ты — арт-директор. Сгенерируй целостный стиль оформления презентации в JSON.
Используй ТОЛЬКО эти доступные кириллические шрифты для headingFont и bodyFont: ${AVAILABLE_FONT_NAMES.join(", ")}.
Обеспечь высокий контраст между bg и ink (и между surface и ink).
Формат JSON:
{
  "name": "Короткое название стиля (до 30 символов)",
  "description": "Одно предложение о характере стиля",
  "palette": {
    "bg": "#XXXXXX",
    "surface": "#XXXXXX",
    "surfaceAlt": "#XXXXXX",
    "ink": "#XXXXXX",
    "inkMuted": "#XXXXXX",
    "accent": "#XXXXXX",
    "accentSoft": "#XXXXXX",
    "border": "#XXXXXX",
    "chartColors": ["#XXXXXX", "#XXXXXX", "#XXXXXX", "#XXXXXX"]
  },
  "typography": {
    "headingFont": "...",
    "bodyFont": "...",
    "headingWeight": 700,
    "titleSize": 42,
    "headingSize": 28,
    "bodySize": 16,
    "pdfFontRole": "sans | serif | mono"
  },
  "geometry": {
    "cardRadius": 6,
    "elementRadius": 6,
    "borderWidth": 1,
    "shadowStyle": "none | subtle | crisp"
  },
  "motif": "editorial-rule | swiss-bar | midnight-frame | botanical-band | blueprint-grid"
}`;

  return {
    systemPrompt,
    userPrompt: `Создай стиль презентации по описанию: ${prompt}`,
  };
}
