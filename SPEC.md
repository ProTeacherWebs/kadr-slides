# SPEC — Техническая спецификация проекта «Кадр» (`kadr-slides`)

## 1. Технологический стек

- **Framework:** Next.js `16.5.1` (App Router, `src/` directory, Turbopack), React `19.3`, TypeScript `5.x`.
- **Styling & Icons:** Tailwind CSS v4 + CSS-переменные, `@phosphor-icons/react` (единый комплект иконок без клишированных AI-глифов).
- **Client Persistence:** IndexedDB (`kadr-slides-db`) с graceful fallback на `localStorage`.
- **Import & Document Parsing:** `jszip` + `fast-xml-parser` (выделенный PPTX-парсер), `mammoth` (DOCX), `unpdf` (PDF).
- **Export:** `pdf-lib` + `@pdf-lib/fontkit` + статические SIL OFL TTF-шрифты в `public/fonts/` (векторный PDF), `pptxgenjs` (нативный PPTX).
- **Validation:** `zod`.
- **Testing:** Playwright (`@playwright/test`) + `tsx` (локальный mock-сервер протоколов Gemini & Groq для детерминированных E2E-проверок).

---

## 2. Архитектура модулей

```text
d:\Миша\15-00\kadr-slides\
├── PRD.md
├── SPEC.md
├── TASKS.md
├── .env.example / .env.local
├── public/fonts/
│   ├── PTSans-Regular.ttf
│   ├── PTSans-Bold.ttf
│   ├── PTSerif-Regular.ttf
│   ├── PTSerif-Bold.ttf
│   └── PTMono-Regular.ttf
├── src/
│   ├── types/presentation.ts         # Единая схема Deck, Slide, SlideElement, Theme, Telemetry
│   ├── lib/
│   │   ├── themes/presets.ts         # 5 встроенных стилей + applyThemeToDeck
│   │   ├── layout/
│   │   │   ├── layouts.ts            # 12 композиций + reflowSlideToLayout
│   │   │   └── overflow-engine.ts    # Оценка высоты текста и 3-уровневый guard
│   │   ├── storage/db.ts             # IndexedDB CRUD + демо-презентация по запросу
│   │   ├── ai/
│   │   │   ├── config.ts             # Переменные окружения и дефолтные модели
│   │   │   ├── providers.ts          # Клиенты Gemini Hydrogen и Groq + авто-fallback
│   │   │   └── prompts.ts            # Промпты генерации, AI-правок и стилей
│   │   ├── pptx-import/              # ОТДЕЛЬНЫЙ МОДУЛЬ ИМПОРТА PPTX
│   │   │   ├── types.ts
│   │   │   ├── xml-helpers.ts
│   │   │   ├── theme-parser.ts
│   │   │   ├── media-extractor.ts
│   │   │   ├── shape-mapper.ts
│   │   │   ├── slide-parser.ts
│   │   │   └── index.ts
│   │   ├── import/document-parsers.ts # DOCX (mammoth) и PDF (unpdf)
│   │   ├── editor/history.ts         # Атомарный стек Undo/Redo
│   │   └── export/
│   │       ├── pdf-exporter.ts       # Векторный PDF (960x540 pt, кириллица)
│   │       └── pptx-exporter.ts      # Нативный PPTX (LAYOUT_16x9)
│   ├── components/
│   │   ├── layout/TopNav.tsx
│   │   ├── ai/ProviderSelector.tsx
│   │   ├── slide/
│   │   │   ├── SlideRenderer.tsx     # Общий рендерер 960x540 (превью, холст, diff, показ)
│   │   │   ├── ChartSvg.tsx          # Интерактивные SVG-диаграммы
│   │   │   └── DiagramSvg.tsx        # SVG-схемы (flow/process/hierarchy/cycle)
│   │   └── editor/
│   │       ├── EditorToolbar.tsx
│   │       ├── SlideFilmstrip.tsx
│   │       ├── SlideCanvas.tsx
│   │       ├── EditorInspector.tsx
│   │       ├── AiAssistantPanel.tsx
│   │       ├── AiDiffModal.tsx
│   │       └── PresentationMode.tsx
│   └── app/
│       ├── page.tsx                  # Главная: проекты, поиск, CRUD, экспорт
│       ├── create/page.tsx           # Студия создания: промпт/текст/импорт + SSE
│       ├── editor/[id]/page.tsx      # Редактор слайдов
│       └── api/
│           ├── ai/status/route.ts
│           ├── ai/generate/route.ts
│           ├── ai/edit/route.ts
│           ├── ai/style/route.ts
│           ├── import/route.ts
│           └── export/
│               ├── pdf/route.ts
│               └── pptx/route.ts
└── e2e/
    ├── mock-llm-server.ts
    └── full-suite.spec.ts
```

---

## 3. Единая модель данных (Canvas `960 × 540`)

Все координаты элементов задаются в логических пикселях на холсте `960 × 540` (соотношение `16:9`):
- В веб-рендерере холст масштабируется CSS `transform: scale(...)` без потери пропорций.
- В PDF (`pdf-lib`) страница создаётся размером `960 × 540 pt`, координата `pdfY = 540 - y - h`.
- В PPTX (`pptxgenjs`, `LAYOUT_16x9` = `10 × 5.625 in`): `inX = (x / 960) * 10`, `inY = (y / 540) * 5.625`, `pt = round(px * 0.75)`.

### Типы элементов (`SlideElement`)
1. `text`: `text`, `fontFamily`, `fontSize`, `fontWeight`, `italic`, `underline`, `color`, `align`, `lineHeight`, `bullets`, `backgroundColor`, `borderColor`, `borderRadius`, `padding`, `role` (`'title' | 'subtitle' | 'heading' | 'body' | 'metric' | 'quote' | 'caption'`).
2. `shape`: `shapeType` (`'rect' | 'roundRect' | 'ellipse' | 'line' | 'arrow'`), `fill`, `stroke`, `strokeWidth`, `opacity`, `borderRadius`.
3. `image`: `src` (data URL), `alt`, `fit` (`'cover' | 'contain'`), `borderRadius`.
4. `table`: `headers: string[]`, `rows: string[][]`, `headerBg`, `headerColor`, `cellBg`, `altRowBg`, `textColor`, `borderColor`, `fontSize`.
5. `chart`: `chartType` (`'bar' | 'line' | 'area' | 'pie' | 'donut'`), `title`, `labels: string[]`, `series: { name: string; values: number[]; color?: string }[]`, `showLegend`, `showValues`.
6. `diagram`: `diagramType` (`'flow' | 'process' | 'hierarchy' | 'cycle'`), `title`, `nodes: { id: string; label: string; sublabel?: string; color?: string }[]`, `edges: { from: string; to: string; label?: string }[]`.

---

## 4. Стили и контроль переполнения

### 4.1. Пять встроенных стилей (`PresentationTheme`)
| ID | Название | Фон | Типографика (заголовок / текст) | Акцент | Мотив | Радиусы |
|---|---|---|---|---|---|---|
| `editorial` | Редакция | `#FAF8F4` | Cormorant Garamond / Golos Text | `#9F1239` | `editorial-rule` | `2px` |
| `swiss` | Швейцарская сетка | `#FFFFFF` | Manrope / IBM Plex Sans | `#DC2626` | `swiss-bar` | `0px` |
| `midnight` | Ночной брифинг | `#0F172A` | Montserrat / PT Sans | `#D4A853` | `midnight-frame` | `8px` |
| `botanical` | Ботаника и бумага | `#F3F5F0` | Playfair Display / Golos Text | `#1B4332` | `botanical-band` | `14px` |
| `blueprint` | Инженерный чертёж | `#0C1B2A` | IBM Plex Mono / IBM Plex Sans | `#38BDF8` | `blueprint-grid` | `3px` |

### 4.2. Алгоритм защиты от переполнения (`overflow-engine.ts`)
1. **Детерминированная оценка высоты:** симуляция переноса по пробелам с калиброванными таблицами ширины символов кириллицы/латиницы.
2. **Уровень 1 (Масштабирование шрифта):** постепенное уменьшение `fontSize` (заголовок ≥ `22px`, тело ≥ `13px`, подпись ≥ `11px`) до полного устранения переполнения.
3. **Уровень 2 (Смена композиции):** при переполнении в тесной многоколонной композиции перекладка слайда в более просторный макет (`two-column` / вертикальный список).
4. **Уровень 3 (Перенос на следующий слайд):** если текст в режиме `preserve` всё ещё превышает доступную высоту и `totalSlides < 20`, хвост пунктов/абзацев автоматически выносится на новый слайд «Заголовок (продолжение)».

---

## 5. Контракты серверных Route Handlers (`runtime = 'nodejs'`)

### 5.1. Переменные окружения (`.env.local`)
```env
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GROQ_API_KEY=...
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_MODEL=openai/gpt-oss-120b
```
**Специфика вызовов:**
- **Gemini Hydrogen:** `POST ${GEMINI_BASE_URL}/models/${GEMINI_MODEL}:generateContent`, заголовок `x-goog-api-key`, `generationConfig.responseMimeType = "application/json"`, `thinkingConfig: { thinkingLevel: "LOW" }` (без `thinking_budget` и `MINIMAL`, чтобы избежать HTTP 400).
- **Groq:** `POST ${GROQ_BASE_URL}/chat/completions`, `Authorization: Bearer ...`, `model: GROQ_MODEL`, `response_format: { type: "json_object" }`.
- **Fallback-политика:** при ошибке первичного провайдера (отсутствие ключа, таймаут, HTTP 4xx/5xx, невалидный JSON) система автоматически вызывает резервного провайдера и возвращает телеметрию `{ providerUsed, modelUsed, fallbackTriggered, fallbackReason, attemptedProviders }`.

### 5.2. Маршруты API
- `GET /api/ai/status` — статус конфигурации Gemini и Groq.
- `POST /api/ai/generate` — SSE-поток (`status` -> `outline` -> `slide` × N -> `done` / `error`). Принимает `topic`, `sourceText`, `slideCount (3..20)`, `mode ('preserve' | 'rework')`, `themeId`, `customTheme?`, `provider ('auto' | 'gemini' | 'groq')`, `allowLocalFallback?`.
- `POST /api/ai/edit` — правка `element | slide | deck` (по умолчанию в `auto` используется Groq `openai/gpt-oss-120b` с fallback на Gemini Hydrogen). Возвращает `{ updatedSlides, affectedSlideIds, summary, providerMeta }`.
- `POST /api/ai/style` — генерация `PresentationTheme` по текстовому промпту.
- `POST /api/import` — `multipart/form-data`: `.pptx` -> `importPptxBuffer` (с `preservedDeck` + `plainText`), `.docx` -> `mammoth`, `.pdf` -> `unpdf`.
- `POST /api/export/pdf` — возвращает `application/pdf` (векторные примитивы + встроенные TTF-шрифты).
- `POST /api/export/pptx` — возвращает `.pptx` через `pptxgenjs`.

---

## 6. Тестирование Playwright

В `e2e/mock-llm-server.ts` поднимается локальный HTTP-сервер, эмулирующий реальные маршруты Gemini 4 Hydrogen и Groq `openai/gpt-oss-120b` с управляемой инъекцией HTTP 429/500. Это позволяет в `e2e/full-suite.spec.ts` без внешних квот проверить:
- сборку и отсутствие console/page errors;
- адаптивность (`1440×900`, `768×1024`, `390×844`);
- обоих провайдеров и автоматический fallback в обе стороны;
- потоковую генерацию до 20 слайдов и защиту от переполнения;
- импорт DOCX, PDF и дизайн-сохраняющий импорт PPTX;
- ручное редактирование (inline-текст, D&D/resize, ползунок шрифта, диаграмма с данными, таблица, схема, 5 стилей, создание/удаление стиля, макеты, полноэкранный режим);
- AI-редактирование, модалку «До / После» (отклонить / применить) и атомарный Undo/Redo;
- управление проектами на `/` + сохранение в IndexedDB после перезагрузки;
- векторный PDF (проверка выделяемости кириллицы через `unpdf`!) и нативный PPTX (проверка XML `<a:t>`, `<c:chart>`, `<a:tbl>` через `jszip`).
