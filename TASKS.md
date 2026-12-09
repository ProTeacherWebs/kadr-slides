# TASKS — Пошаговый план разработки сервиса «Кадр» (`kadr-slides`)

Работа выполняется строго по этапам. После каждого этапа выполняются `npm.cmd run lint`, `npx.cmd tsc --noEmit`, `npm.cmd run build`, фиксация изменений в Git / GitHub и ожидание одобрения пользователя перед переходом к следующему этапу.

---

## Этап 1. Инициализация проекта, спецификация (PRD/SPEC/TASKS), шрифты и первый пуш на GitHub
- [x] **1.1** Создать Next.js (App Router, TypeScript, Tailwind CSS, ESLint) в `d:\Миша\15-00\kadr-slides` и установить зависимости (`@phosphor-icons/react`, `pptxgenjs`, `pdf-lib`, `@pdf-lib/fontkit`, `jszip`, `fast-xml-parser`, `mammoth`, `unpdf`, `zod`, `@playwright/test`, `tsx`)
- [x] **1.2** Оформить документацию `PRD.md`, `SPEC.md`, `TASKS.md`, настроить `next.config.ts`, `.gitignore`, `.env.example`, `.env.local`
- [x] **1.3** Скачать и проверить открытые кириллические TTF-шрифты (PT Sans, PT Serif, PT Mono) в `public/fonts/` для векторного PDF-экспорта
- [x] **1.4** Выполнить проверки Этапа 1: `npm.cmd run lint`, `npx.cmd tsc --noEmit`, `npm.cmd run build`
- [x] **1.5** Создать репозиторий `kadr-slides` на GitHub через CLI, выполнить первый коммит и `git push`

---

## Этап 2. Модель данных, дизайн-система, 5 стилей, 12 макетов, защита от переполнения и IndexedDB
- [ ] **2.1** Настроить кириллические Google Fonts (`Golos Text`, `IBM Plex Mono`, `Cormorant Garamond`, `Manrope`, `Montserrat`, `Playfair Display`, `IBM Plex Sans`, `PT Sans`) и базовые токены Anti-Slop студии в `src/app/layout.tsx` и `src/app/globals.css`
- [ ] **2.2** Описать полную модель презентации (`SLIDE_WIDTH = 960`, `SLIDE_HEIGHT = 540`, `SlideElement` 6 типов, `PresentationTheme`, `ProviderTelemetry`) в `src/types/presentation.ts`
- [ ] **2.3** Реализовать 5 полноценных встроенных стилей (`editorial`, `swiss`, `midnight`, `botanical`, `blueprint`) с разной типографикой, геометрией и структурными мотивами (`src/lib/themes/presets.ts`)
- [ ] **2.4** Реализовать галерею из 12 макетов с перекладкой (`src/lib/layout/layouts.ts`) и 3-уровневый движок контроля переполнения текста без обрезания и битых переносов (`src/lib/layout/overflow-engine.ts`)
- [ ] **2.5** Реализовать слой IndexedDB (`src/lib/storage/db.ts`) для проектов, пользовательских стилей и настроек + проверить `lint`, `tsc`, `build`

---

## Этап 3. AI-архитектура: Gemini Hydrogen + Groq (`openai/gpt-oss-120b`), авто-fallback и SSE-поток
- [ ] **3.1** Реализовать `src/lib/ai/config.ts` и `src/lib/ai/providers.ts` для Gemini Hydrogen (`gemini-4-hydrogen`) и Groq (`openai/gpt-oss-120b`) с автоматическим fallback и телеметрией
- [ ] **3.2** Реализовать промпты и валидацию схем в `src/lib/ai/prompts.ts` (режимы *сохранения формулировок* и *AI-переработки*, свободные AI-команды, генератор стилей)
- [ ] **3.3** Реализовать `GET /api/ai/status` и `POST /api/ai/generate` с потоковой выдачей SSE (`ReadableStream`: `status`, `outline`, `slide`, `done`, `error`) для 3–20 слайдов и встроенным контролем переполнения
- [ ] **3.4** Реализовать `POST /api/ai/edit` (блок / слайд / вся презентация, по умолчанию Groq с fallback на Gemini) и `POST /api/ai/style`
- [ ] **3.5** Проверить `lint`, `tsc`, `build`

---

## Этап 4. Импорт DOCX/PDF и отдельный модуль импорта PPTX с сохранением дизайна
- [ ] **4.1** Создать изолированный модуль `src/lib/pptx-import/` (`types.ts`, `xml-helpers.ts`, `theme-parser.ts`, `media-extractor.ts`, `shape-mapper.ts`, `slide-parser.ts`, `index.ts`) с разбором фонов, координат, шрифтов, фигур, таблиц и изображений
- [ ] **4.2** Реализовать парсинг `.docx` (`mammoth`) и `.pdf` (`unpdf`) в `src/lib/import/document-parsers.ts`
- [ ] **4.3** Реализовать серверный Route Handler `POST /api/import` с разделением сценариев для PPTX (сохранение дизайна) и текстовых документов
- [ ] **4.4** Проверить `lint`, `tsc`, `build`

---

## Этап 5. Единый рендерер слайдов, главная страница (`/`) и студия потоковой генерации (`/create`)
- [ ] **5.1** Реализовать общий рендерер слайдов `SlideRenderer.tsx`, интерактивные SVG-диаграммы `ChartSvg.tsx` и схемы `DiagramSvg.tsx`
- [ ] **5.2** Реализовать навигационную панель `TopNav.tsx` и ручной переключатель провайдера `ProviderSelector.tsx`
- [ ] **5.3** Реализовать главную страницу `/` (список проектов с живыми миниатюрами, поиск, открытие, переименование, дублирование, сохранение, удаление)
- [ ] **5.4** Реализовать студию создания `/create` (тема / текст / импорт DOCX, PDF, PPTX; слайдер 3–20 слайдов; 2 режима обработки; галерея 5 стилей + создание/удаление пользовательских стилей; потоковая SSE-анимация слайдов)
- [ ] **5.5** Проверить `lint`, `tsc`, `build`

---

## Этап 6. Визуальный и AI-редактор уровня Google Slides (`/editor/[id]`)
- [ ] **6.1** Реализовать атомарный стек истории Undo/Redo (`src/lib/editor/history.ts`) с одношаговым откатом массовых AI-операций и автосохранением в IndexedDB
- [ ] **6.2** Реализовать `SlideCanvas.tsx` (inline-редактирование текста и ячеек таблиц, drag-and-drop, 8-точечный resize, магнитные направляющие, горячие клавиши, индикатор переполнения)
- [ ] **6.3** Реализовать панель вставки/действий `EditorToolbar.tsx`, ленту слайдов `SlideFilmstrip.tsx` (с мобильным drawer) и инспектор `EditorInspector.tsx` (ползунок размера шрифта, форматирование, редактируемые таблицы данных для диаграмм, схемы, макеты, стили)
- [ ] **6.4** Реализовать `AiAssistantPanel.tsx` и окно визуального сравнения «До / После» `AiDiffModal.tsx` с обязательным подтверждением
- [ ] **6.5** Реализовать полноэкранный режим презентации `PresentationMode.tsx`
- [ ] **6.6** Проверить `lint`, `tsc`, `build`

---

## Этап 7. Векторный PDF-экспорт и нативный PPTX-экспорт (до 20 слайдов)
- [ ] **7.1** Реализовать векторный экспорт PDF (`src/lib/export/pdf-exporter.ts` + `POST /api/export/pdf`) через `pdf-lib` и `@pdf-lib/fontkit` с полной поддержкой кириллицы, выделяемым текстом, векторными графиками, таблицами и схемами
- [ ] **7.2** Реализовать нативный экспорт PPTX (`src/lib/export/pptx-exporter.ts` + `POST /api/export/pptx`) через `pptxgenjs` с редактируемыми текстовыми блоками, таблицами, фигурами и нативными диаграммами
- [ ] **7.3** Подключить выгрузку PDF и PPTX на главной странице и в редакторе
- [ ] **7.4** Проверить `lint`, `tsc`, `build`

---

## Этап 8. Комплексное тестирование Playwright, исправления и финальный отчёт
- [ ] **8.1** Реализовать локальный mock-сервер LLM (`e2e/mock-llm-server.ts`) для детерминированной проверки Gemini Hydrogen, Groq `openai/gpt-oss-120b` и автоматического fallback при 429/500 в обе стороны
- [ ] **8.2** Написать и прогнать E2E-набор `e2e/full-suite.spec.ts` (адаптивность, провайдеры, fallback, SSE 3–20 слайдов, переполнение, импорт DOCX/PDF/PPTX, визуальное редактирование, стили, AI-правки + «До/После», Undo/Redo, векторный PDF, нативный PPTX)
- [ ] **8.3** Исправить все выявленные дефекты и повторно прогнать `lint`, `tsc`, `build` и `npx.cmd playwright test`
- [ ] **8.4** Обновить `TASKS.md`, сделать финальный коммит и `git push` на GitHub
- [ ] **8.5** Подготовить итоговый отчёт и пошаговую инструкцию по получению API-ключей Gemini и Groq
