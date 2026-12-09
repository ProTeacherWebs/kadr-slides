import {
  AppSettings,
  Deck,
  PresentationTheme,
  SlideContentDraft,
} from "@/types/presentation";
import { BUILTIN_THEMES } from "@/lib/themes/presets";
import { buildSlideFromDraft } from "@/lib/layout/layouts";
import { createId } from "@/lib/utils";

const DB_NAME = "kadr-slides-db";
const DB_VERSION = 1;
const STORE_DECKS = "decks";
const STORE_STYLES = "customStyles";
const STORE_SETTINGS = "settings";

const LS_DECKS_KEY = "kadr_fallback_decks";
const LS_STYLES_KEY = "kadr_fallback_styles";
const LS_SETTINGS_KEY = "kadr_fallback_settings";

function hasIndexedDb(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_STYLES)) {
        db.createObjectStore(STORE_STYLES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string, lsKey: string): Promise<T[]> {
  if (!hasIndexedDb()) {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(lsKey);
      return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
      return [];
    }
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T, lsKey: string, idKey = "id"): Promise<void> {
  if (!hasIndexedDb()) {
    if (typeof window === "undefined") return;
    const all = await getAllFromStore<Record<string, unknown>>(storeName, lsKey);
    const v = value as Record<string, unknown>;
    const idx = all.findIndex((item) => item[idKey] === v[idKey]);
    if (idx >= 0) all[idx] = v;
    else all.push(v);
    window.localStorage.setItem(lsKey, JSON.stringify(all));
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string, lsKey: string, idKey = "id"): Promise<void> {
  if (!hasIndexedDb()) {
    if (typeof window === "undefined") return;
    const all = await getAllFromStore<Record<string, unknown>>(storeName, lsKey);
    const next = all.filter((item) => item[idKey] !== key);
    window.localStorage.setItem(lsKey, JSON.stringify(next));
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listDecks(): Promise<Deck[]> {
  const decks = await getAllFromStore<Deck>(STORE_DECKS, LS_DECKS_KEY);
  return decks.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getDeck(id: string): Promise<Deck | null> {
  if (!hasIndexedDb()) {
    const all = await listDecks();
    return all.find((d) => d.id === id) ?? null;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DECKS, "readonly");
    const req = tx.objectStore(STORE_DECKS).get(id);
    req.onsuccess = () => resolve((req.result as Deck) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDeck(deck: Deck): Promise<Deck> {
  const updated: Deck = {
    ...deck,
    updatedAt: new Date().toISOString(),
  };
  await putInStore(STORE_DECKS, updated, LS_DECKS_KEY);
  return updated;
}

export async function deleteDeck(id: string): Promise<void> {
  await deleteFromStore(STORE_DECKS, id, LS_DECKS_KEY);
}

export async function renameDeck(id: string, title: string): Promise<Deck | null> {
  const existing = await getDeck(id);
  if (!existing) return null;
  const trimmed = title.trim() || "Без названия";
  return saveDeck({ ...existing, title: trimmed });
}

export async function duplicateDeck(id: string): Promise<Deck | null> {
  const existing = await getDeck(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const copy: Deck = {
    ...structuredClone(existing),
    id: createId("deck"),
    title: `${existing.title} (копия)`,
    createdAt: now,
    updatedAt: now,
  };
  await saveDeck(copy);
  return copy;
}

export async function listCustomStyles(): Promise<PresentationTheme[]> {
  return getAllFromStore<PresentationTheme>(STORE_STYLES, LS_STYLES_KEY);
}

export async function saveCustomStyle(style: PresentationTheme): Promise<void> {
  await putInStore(STORE_STYLES, { ...style, isCustom: true }, LS_STYLES_KEY);
}

export async function deleteCustomStyle(id: string): Promise<void> {
  await deleteFromStore(STORE_STYLES, id, LS_STYLES_KEY);
}

export async function getSettings(): Promise<AppSettings> {
  if (!hasIndexedDb()) {
    if (typeof window === "undefined") return { preferredProvider: "auto" };
    try {
      const raw = window.localStorage.getItem(LS_SETTINGS_KEY);
      return raw ? (JSON.parse(raw) as AppSettings) : { preferredProvider: "auto" };
    } catch {
      return { preferredProvider: "auto" };
    }
  }
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_SETTINGS, "readonly");
    const req = tx.objectStore(STORE_SETTINGS).get("app");
    req.onsuccess = () => {
      const val = req.result as { key: string; preferredProvider: AppSettings["preferredProvider"] } | undefined;
      resolve({ preferredProvider: val?.preferredProvider ?? "auto" });
    };
    req.onerror = () => resolve({ preferredProvider: "auto" });
  });
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!hasIndexedDb()) {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    }
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, "readwrite");
    tx.objectStore(STORE_SETTINGS).put({ key: "app", ...settings });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function createSampleDeck(): Deck {
  const theme = BUILTIN_THEMES[0];
  const now = new Date().toISOString();
  const drafts: SlideContentDraft[] = [
    {
      layout: "title",
      eyebrow: "Пример структуры презентации",
      title: "Запуск аналитической платформы Q3",
      subtitle:
        "Архитектура релиза, ключевые метрики готовности и план внедрения для корпоративных команд.",
    },
    {
      layout: "big-metric",
      title: "Целевые ориентиры релиза",
      metrics: [
        { value: "99.9%", label: "Целевая доступность ядра сервиса" },
        { value: "14 дней", label: "Среднее время пилотного внедрения" },
        { value: "−38%", label: "Снижение ручной подготовки отчётов" },
      ],
      body: "Базовые метрики зафиксированы на этапе архитектурного аудита и проверяются еженедельно.",
    },
    {
      layout: "two-column",
      title: "Приоритеты первого этапа",
      columns: [
        {
          heading: "Инфраструктура и данные",
          items: [
            "Единый реестр источников без дублирования",
            "Контроль качества входящих таблиц",
            "Автоматическое версионирование схем",
          ],
        },
        {
          heading: "Интерфейс и сценарии",
          items: [
            "Быстрая фильтрация без перезагрузки страницы",
            "Совместный разбор отчётов на встречах",
            "Выгрузка в векторный PDF и редактируемый PPTX",
          ],
        },
      ],
    },
    {
      layout: "chart-focus",
      title: "Динамика подключения команд по кварталам",
      chart: {
        chartType: "bar",
        title: "Активные рабочие группы",
        labels: ["Q1", "Q2", "Q3", "Q4"],
        series: [
          { name: "Пилот", values: [12, 24, 38, 56] },
          { name: "Прод", values: [6, 16, 29, 48] },
        ],
      },
      bullets: [
        "Во втором полугодии фокус смещается на команды операционной аналитики",
        "Прогноз учитывает только подтверждённые заявки подразделений",
      ],
    },
    {
      layout: "diagram-flow",
      title: "Маршрут обработки документа",
      diagram: {
        diagramType: "flow",
        nodes: [
          { id: "n1", label: "Импорт", sublabel: "DOCX / PDF / PPTX" },
          { id: "n2", label: "Разбор", sublabel: "Выделение тезисов" },
          { id: "n3", label: "Вёрстка", sublabel: "Контроль переполнения" },
          { id: "n4", label: "Выпуск", sublabel: "PDF и PPTX" },
        ],
        edges: [
          { from: "n1", to: "n2" },
          { from: "n2", to: "n3" },
          { from: "n3", to: "n4" },
        ],
      },
    },
    {
      layout: "table-focus",
      title: "План контрольных вех",
      table: {
        headers: ["Веха", "Ответственный контур", "Срок"],
        rows: [
          ["Финализация API и схемы", "Бэкенд-команда", "Неделя 2"],
          ["Нагрузочное тестирование экспорта", "QA-инженеры", "Неделя 4"],
          ["Открытый пилот в 5 отделах", "Продукт и внедрение", "Неделя 6"],
        ],
      },
    },
  ];

  return {
    id: createId("deck"),
    title: "Запуск аналитической платформы Q3",
    themeId: theme.id,
    slides: drafts.map((d, idx) => buildSlideFromDraft(d, theme, idx)),
    createdAt: now,
    updatedAt: now,
    sourceKind: "sample",
  };
}
