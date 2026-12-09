import {
  GenerationMode,
  MAX_SLIDES,
  MIN_SLIDES,
  PresentationTheme,
  Slide,
  SlideContentDraft,
  SlideLayoutId,
} from "@/types/presentation";
import { buildSlideFromDraft, reflowSlideToLayout } from "./layouts";
import { enforceDeckOverflowGuard } from "./overflow-engine";
import { clamp, createId } from "@/lib/utils";
import { BUILTIN_THEMES } from "@/lib/themes/presets";

const REWORK_LAYOUT_SEQUENCE: SlideLayoutId[] = [
  "two-column",
  "big-metric",
  "chart-focus",
  "diagram-flow",
  "comparison",
  "timeline",
  "table-focus",
  "three-column",
  "quote",
  "image-split",
];

function splitParagraphsClean(text: string): string[] {
  return text
    .split(/\n{2,}|\r?\n(?=[•\-—\d])/)
    .map((block) => block.trim())
    .filter(Boolean);
}

export function buildLocalDeckSlides(opts: {
  topic: string;
  sourceText: string;
  slideCount: number;
  mode: GenerationMode;
  theme: PresentationTheme;
}): { title: string; slides: Slide[] } {
  const count = clamp(opts.slideCount, MIN_SLIDES, MAX_SLIDES);
  const cleanTopic = opts.topic.trim() || "Новая презентация";
  const rawSource = opts.sourceText.trim();

  const drafts: SlideContentDraft[] = [];

  if (opts.mode === "preserve" && rawSource.length > 0) {
    const blocks = splitParagraphsClean(rawSource);
    const titleText =
      opts.topic.trim() || blocks[0]?.slice(0, 70) || "Презентация из документа";

    drafts.push({
      layout: "title",
      title: titleText,
      subtitle: blocks[0] && blocks[0] !== titleText ? blocks[0].slice(0, 180) : undefined,
      eyebrow: "Исходные формулировки сохранены",
    });

    const contentBlocks =
      blocks.length > 1 ? blocks.slice(1) : [rawSource];
    const targetBodySlides = Math.max(1, count - 1);
    const chunkSize = Math.max(1, Math.ceil(contentBlocks.length / targetBodySlides));

    for (let i = 0; i < targetBodySlides; i++) {
      const slice = contentBlocks.slice(i * chunkSize, (i + 1) * chunkSize);
      if (slice.length === 0) break;
      const joined = slice.join("\n\n");
      const firstLine = slice[0].split(/\r?\n/)[0].slice(0, 68);
      drafts.push({
        layout: slice.length >= 2 && joined.length < 700 ? "two-column" : "freeform",
        title: firstLine || `Раздел ${i + 1}`,
        body: joined,
        bullets: slice.length > 1 ? slice : undefined,
      });
    }

    while (drafts.length < count) {
      drafts.push({
        layout: "section",
        title: `Дополнительный блок ${drafts.length}`,
        subtitle: "Место для уточнения тезисов в редакторе",
      });
    }
  } else {
    drafts.push({
      layout: "title",
      eyebrow: "Раскадровка презентации",
      title: cleanTopic,
      subtitle: rawSource
        ? rawSource.slice(0, 160)
        : "Ключевые тезисы, структура решений, показатели и план действий.",
    });

    const sourceLines = rawSource
      ? rawSource
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
      : [];

    for (let i = 1; i < count; i++) {
      const isLast = i === count - 1;
      const layout: SlideLayoutId = isLast
        ? "table-focus"
        : REWORK_LAYOUT_SEQUENCE[(i - 1) % REWORK_LAYOUT_SEQUENCE.length];

      const excerpt = sourceLines[i - 1] || "";

      switch (layout) {
        case "big-metric":
          drafts.push({
            layout,
            title: `Ключевые показатели: ${cleanTopic.slice(0, 42)}`,
            metrics: [
              { value: "88%", label: "Целевая полнота охвата задач" },
              { value: "3.1×", label: "Ускорение рабочего цикла" },
              { value: "Q3", label: "Плановый горизонт запуска" },
            ],
            body: excerpt || "Метрики можно скорректировать напрямую в визуальном редакторе.",
          });
          break;
        case "chart-focus":
          drafts.push({
            layout,
            title: `Динамика по теме «${cleanTopic.slice(0, 34)}»`,
            chart: {
              chartType: i % 2 === 0 ? "line" : "bar",
              title: "Динамика по этапам",
              labels: ["Этап 1", "Этап 2", "Этап 3", "Этап 4"],
              series: [
                { name: "План", values: [25, 42, 64, 85] },
                { name: "Прогноз", values: [22, 48, 70, 92] },
              ],
            },
            bullets: [
              excerpt || "Ключевой рост приходится на второй и третий этапы",
              "Все числовые ряды редактируются в инспекторе справа",
            ],
          });
          break;
        case "diagram-flow":
          drafts.push({
            layout,
            title: "Архитектура и последовательность шагов",
            diagram: {
              diagramType: "flow",
              nodes: [
                { id: "n1", label: "Анализ", sublabel: "Сбор требований" },
                { id: "n2", label: "Модель", sublabel: "Проектирование" },
                { id: "n3", label: "Запуск", sublabel: "Пилот и проверка" },
                { id: "n4", label: "Масштаб", sublabel: "Тиражирование" },
              ],
              edges: [
                { from: "n1", to: "n2" },
                { from: "n2", to: "n3" },
                { from: "n3", to: "n4" },
              ],
            },
          });
          break;
        case "table-focus":
          drafts.push({
            layout,
            title: isLast ? "Итоговый план действий" : "Сводная матрица решений",
            table: {
              headers: ["Направление", "Ключевое действие", "Ожидаемый эффект"],
              rows: [
                ["Процессы", "Стандартизация входных данных", "Сокращение ошибок"],
                ["Команда", "Распределение зон ответственности", "Прозрачные сроки"],
                ["Контроль", "Еженедельная проверка метрик", "Предсказуемый результат"],
              ],
            },
          });
          break;
        case "quote":
          drafts.push({
            layout,
            title: "Ключевой принцип",
            quote: {
              text:
                excerpt ||
                `Успех проекта «${cleanTopic}» определяется ясностью структуры и измеримостью каждого этапа.`,
              author: "Проектный контур",
            },
          });
          break;
        case "timeline":
          drafts.push({
            layout,
            title: "Дорожная карта реализации",
            timelineSteps: [
              { period: "Неделя 1–2", title: "Подготовка", detail: "Аудит и фиксация вводных" },
              { period: "Неделя 3–5", title: "Сборка", detail: "Основная реализация ядра" },
              { period: "Неделя 6–8", title: "Проверка", detail: "Тестирование и приёмка" },
              { period: "Неделя 9+", title: "Релиз", detail: "Переход в промышленную работу" },
            ],
          });
          break;
        case "comparison":
          drafts.push({
            layout,
            title: "Сравнение подходов",
            columns: [
              {
                heading: "Базовый вариант",
                items: [
                  "Разрозненные инструменты",
                  "Высокие трудозатраты на сборку",
                  "Зависимость от ручных правок",
                ],
              },
              {
                heading: "Целевой подход",
                items: [
                  "Единый управляемый процесс",
                  "Автоматическая структура слайдов",
                  "Прозрачный контроль качества",
                ],
              },
            ],
          });
          break;
        default:
          drafts.push({
            layout,
            title: `${cleanTopic.slice(0, 44)} — блок ${i}`,
            columns: [
              {
                heading: "Ключевые вводные",
                items: [
                  excerpt || "Определение основной задачи и границ проекта",
                  "Приоритизация сценариев с наибольшим эффектом",
                ],
              },
              {
                heading: "Практические шаги",
                items: [
                  "Согласование критериев качества на старте",
                  "Фиксация ответственных и контрольных точек",
                ],
              },
            ],
          });
      }
    }
  }

  const rawSlides = drafts.map((d, idx) =>
    buildSlideFromDraft(d, opts.theme, idx)
  );
  const guardedSlides = enforceDeckOverflowGuard(
    rawSlides,
    opts.theme,
    MAX_SLIDES,
    reflowSlideToLayout
  );

  return {
    title: cleanTopic,
    slides: guardedSlides,
  };
}

export function buildLocalCustomStyle(prompt: string): PresentationTheme {
  const lower = prompt.toLowerCase();
  const isDark =
    /тёмн|темн|ночн|черн|чёрн|dark|night|графит|уголь/.test(lower);
  const isSerif =
    /журнал|книж|редакц|классик|антикв|serif|editorial|люкс|премиум/.test(
      lower
    );
  const isMono =
    /черт[её]ж|инженер|код|техн|моно|mono|blueprint|схем/.test(lower);

  let accent = "#1A56DB";
  if (/зелен|зелён|лес|эко|ботан|изумруд|green|emerald/.test(lower)) {
    accent = isDark ? "#34D399" : "#1B4332";
  } else if (/красн|бордо|вишн|алый|crimson|red|терракот/.test(lower)) {
    accent = isDark ? "#FB7185" : "#9F1239";
  } else if (/золот|охр|янтар|оранж|gold|amber|тепл|тёпл/.test(lower)) {
    accent = isDark ? "#D4A853" : "#B45309";
  } else if (/фиолет|пурпур|indigo|plum/.test(lower)) {
    accent = isDark ? "#A78BFA" : "#4338CA";
  } else if (/бирюз|голуб|cyan|морск/.test(lower)) {
    accent = isDark ? "#38BDF8" : "#0E7490";
  }

  const bg = isDark ? "#111827" : /крем|бумаг|тепл|тёпл|песоч/.test(lower) ? "#FAF7F0" : "#FFFFFF";
  const surface = isDark ? "#1E293B" : "#FFFFFF";
  const surfaceAlt = isDark ? "#273549" : "#F1F3F5";
  const ink = isDark ? "#F8FAFC" : "#16181A";
  const inkMuted = isDark ? "#94A3B8" : "#596066";
  const border = isDark ? "#334155" : "#D8DCE0";

  const base = BUILTIN_THEMES[0];
  const headingFont = isMono
    ? "IBM Plex Mono"
    : isSerif
      ? "Playfair Display"
      : "Manrope";
  const bodyFont = isMono ? "IBM Plex Sans" : "Golos Text";

  const shortTitle = prompt.trim().slice(0, 32) || "Пользовательский стиль";

  return {
    id: createId("style"),
    name: shortTitle,
    description: `Стиль по описанию: ${prompt.trim().slice(0, 80)}`,
    isCustom: true,
    palette: {
      bg,
      surface,
      surfaceAlt,
      ink,
      inkMuted,
      accent,
      accentSoft: isDark ? "#1F2937" : "#EEF2FF",
      border,
      chartColors: [
        accent,
        base.palette.chartColors[1],
        "#0E7490",
        "#B45309",
        "#475569",
      ],
    },
    typography: {
      headingFont,
      bodyFont,
      monoFont: "IBM Plex Mono",
      headingWeight: 700,
      titleSize: 42,
      headingSize: 28,
      bodySize: 16,
      pdfFontRole: isMono ? "mono" : isSerif ? "serif" : "sans",
    },
    geometry: {
      cardRadius: /строг|остр|сетк|квадрат/.test(lower) ? 0 : /мягк|округ/.test(lower) ? 14 : 6,
      elementRadius: /строг|остр|сетк|квадрат/.test(lower) ? 0 : 6,
      borderWidth: 1,
      shadowStyle: isDark ? "subtle" : "none",
    },
    motif: isMono
      ? "blueprint-grid"
      : isDark
        ? "midnight-frame"
        : isSerif
          ? "editorial-rule"
          : "swiss-bar",
  };
}
