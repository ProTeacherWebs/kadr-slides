import { z } from "zod";
import {
  AiEditScope,
  ChartType,
  Deck,
  DiagramType,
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

function stripNulls(val: unknown): unknown {
  if (val === null) return undefined;
  if (Array.isArray(val)) return val.map(stripNulls);
  if (typeof val === "object" && val !== undefined) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      const cleaned = stripNulls(v);
      if (cleaned !== undefined) {
        out[k] = cleaned;
      }
    }
    return out;
  }
  return val;
}

function toNumber(v: unknown): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const cleaned = v.replace(",", ".").replace(/[^0-9.-]/g, "");
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function normalizeChartType(raw?: unknown): ChartType {
  const s = String(raw ?? "bar").toLowerCase();
  if (s.includes("line")) return "line";
  if (s.includes("area")) return "area";
  if (s.includes("pie")) return "pie";
  if (s.includes("donut") || s.includes("doughnut")) return "donut";
  return "bar";
}

function normalizeDiagramType(raw?: unknown): DiagramType {
  const s = String(raw ?? "flow").toLowerCase();
  if (s.includes("process") || s.includes("step")) return "process";
  if (s.includes("hier") || s.includes("tree")) return "hierarchy";
  if (s.includes("cycle") || s.includes("loop")) return "cycle";
  return "flow";
}

function safeParseChart(raw: unknown): SlideContentDraft["chart"] {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const labels = Array.isArray(obj.labels)
    ? obj.labels.map((l) => String(l)).filter(Boolean)
    : [];
  const rawSeries = Array.isArray(obj.series) ? obj.series : [];
  const series = rawSeries
    .map((s, idx) => {
      if (!s || typeof s !== "object") return null;
      const sr = s as Record<string, unknown>;
      const values = Array.isArray(sr.values) ? sr.values.map(toNumber) : [];
      if (values.length === 0) return null;
      return {
        name: String(sr.name || `Серия ${idx + 1}`),
        values,
      };
    })
    .filter((s): s is { name: string; values: number[] } => s !== null);

  if (labels.length === 0 || series.length === 0) return undefined;
  return {
    chartType: normalizeChartType(obj.chartType ?? obj.type),
    title: String(obj.title || "Диаграмма"),
    labels,
    series,
  };
}

function safeParseTable(raw: unknown): SlideContentDraft["table"] {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const headers = Array.isArray(obj.headers)
    ? obj.headers.map((h) => String(h)).filter(Boolean)
    : [];
  const rows = Array.isArray(obj.rows)
    ? obj.rows
        .filter((r) => Array.isArray(r))
        .map((r) => (r as unknown[]).map((c) => String(c ?? "")))
    : [];
  if (headers.length === 0) return undefined;
  return { headers, rows };
}

function safeParseDiagram(raw: unknown): SlideContentDraft["diagram"] {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const nodes = Array.isArray(obj.nodes)
    ? obj.nodes
        .filter((n) => n && typeof n === "object")
        .map((n, idx) => {
          const nr = n as Record<string, unknown>;
          return {
            id: String(nr.id || `n${idx + 1}`),
            label: String(nr.label || `Шаг ${idx + 1}`),
            sublabel: nr.sublabel ? String(nr.sublabel) : undefined,
          };
        })
    : [];
  if (nodes.length < 2) return undefined;
  const edges = Array.isArray(obj.edges)
    ? obj.edges
        .filter((e) => e && typeof e === "object")
        .map((e) => {
          const er = e as Record<string, unknown>;
          return {
            from: String(er.from || ""),
            to: String(er.to || ""),
            label: er.label ? String(er.label) : undefined,
          };
        })
        .filter((e) => e.from && e.to)
    : [];
  return {
    diagramType: normalizeDiagramType(obj.diagramType ?? obj.type),
    title: obj.title ? String(obj.title) : undefined,
    nodes,
    edges,
  };
}

const RawSlideDraftSchema = z
  .object({
    layout: z.string().optional(),
    title: z.string().optional(),
    subtitle: z.string().optional(),
    eyebrow: z.string().optional(),
    body: z.string().optional(),
    bullets: z.array(z.union([z.string(), z.number()])).optional(),
    columns: z
      .array(
        z.object({
          heading: z.string().default("Блок"),
          items: z.array(z.union([z.string(), z.number()])).default([]),
        })
      )
      .optional(),
    metrics: z
      .array(
        z.object({
          value: z.union([z.string(), z.number()]).transform(String),
          label: z.string().default("Показатель"),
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
          period: z.string().default("Этап"),
          title: z.string().default("Шаг"),
          detail: z.string().default(""),
        })
      )
      .optional(),
    table: z.unknown().optional(),
    chart: z.unknown().optional(),
    diagram: z.unknown().optional(),
    notes: z.string().optional(),
  })
  .passthrough();

function normalizeLayout(raw?: string): SlideLayoutId {
  if (raw && VALID_LAYOUTS.includes(raw as SlideLayoutId)) {
    return raw as SlideLayoutId;
  }
  return "two-column";
}

function toSlideContentDraft(
  parsed: z.infer<typeof RawSlideDraftSchema>
): SlideContentDraft {
  const chart = safeParseChart(parsed.chart);
  const table = safeParseTable(parsed.table);
  const diagram = safeParseDiagram(parsed.diagram);
  let layout = normalizeLayout(parsed.layout);

  if (layout === "chart-focus" && !chart) layout = "two-column";
  if (layout === "table-focus" && !table) layout = "two-column";
  if (layout === "diagram-flow" && !diagram) layout = "two-column";

  return {
    layout,
    title: parsed.title?.trim() || "Слайд",
    subtitle: parsed.subtitle,
    eyebrow: parsed.eyebrow,
    body: parsed.body,
    bullets: parsed.bullets?.map(String),
    columns: parsed.columns?.map((c) => ({
      heading: c.heading,
      items: c.items.map(String),
    })),
    metrics: parsed.metrics,
    quote: parsed.quote,
    timelineSteps: parsed.timelineSteps,
    table,
    chart,
    diagram,
    notes: parsed.notes,
  };
}

const GeneratedDeckSchema = z.object({
  title: z.string().optional(),
  slides: z.array(RawSlideDraftSchema).min(1),
});

export function parseGeneratedDeckResponse(raw: unknown): {
  title: string;
  slides: SlideContentDraft[];
} {
  const cleaned = stripNulls(raw);
  const parsed = GeneratedDeckSchema.parse(cleaned);
  return {
    title: parsed.title?.trim() || "Новая презентация",
    slides: parsed.slides.map(toSlideContentDraft),
  };
}

const AiEditSlidePatchSchema = z
  .object({
    targetSlideId: z.string().optional(),
    slideId: z.string().optional(),
    textPatches: z.record(z.string(), z.unknown()).optional(),
    patches: z.record(z.string(), z.unknown()).optional(),
    draft: RawSlideDraftSchema.optional(),
  })
  .passthrough();

const AiEditResponseSchema = z
  .object({
    summary: z.string().optional(),
    mode: z.enum(["replace_slides", "append_slide"]).optional(),
    slides: z.array(AiEditSlidePatchSchema).optional(),
    updatedSlides: z.array(AiEditSlidePatchSchema).optional(),
  })
  .passthrough();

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
  const cleaned = stripNulls(raw);
  const parsed = AiEditResponseSchema.parse(cleaned);
  const items = parsed.slides ?? parsed.updatedSlides ?? [];
  if (items.length === 0) {
    throw new Error("Ответ AI-редактора не содержит списка изменённых слайдов");
  }
  return {
    summary: parsed.summary || "Обновление по команде пользователя",
    mode: parsed.mode ?? "replace_slides",
    slides: items.map((item) => {
      const rawPatches = item.textPatches ?? item.patches;
      const textPatches = rawPatches
        ? Object.fromEntries(
            Object.entries(rawPatches).map(([k, v]) => [k, String(v ?? "")])
          )
        : undefined;
      return {
        targetSlideId: item.targetSlideId ?? item.slideId,
        textPatches,
        draft: item.draft ? toSlideContentDraft(item.draft) : undefined,
      };
    }),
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
  const cleaned = stripNulls(raw);
  const parsed = GeneratedStyleSchema.parse(cleaned);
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

  const systemPrompt = `Ты — ведущий архитектор презентаций на русском языке. Возвращай ТОЛЬКО валидный JSON без пояснений и без null-значений (ненужные поля просто опускай).
${modeRule}
Чередуй макеты: title (первый слайд), two-column, three-column, big-metric, quote, comparison, timeline, chart-focus, table-focus, diagram-flow, section.
Избегай нейрослопа и канцелярита. Слайды должны быть лаконичными, чтобы текст не переполнял блоки.
ОБЯЗАТЕЛЬНО верни в массиве "slides" ровно столько слайдов, сколько запросил пользователь — не сокращай количество слайдов.

Схема JSON:
{
  "title": "Название презентации",
  "slides": [
    {
      "layout": "title | section | two-column | three-column | big-metric | quote | comparison | timeline | chart-focus | table-focus | diagram-flow",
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

  const userPrompt = `Создай презентацию, в которой в массиве "slides" должно быть РОВНО ${count} объектов.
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

  const systemPrompt = `Ты — точный AI-редактор презентаций. Отвечай ТОЛЬКО валидным JSON без null-значений.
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
      "draft": { "layout": "...", "title": "..." }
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
