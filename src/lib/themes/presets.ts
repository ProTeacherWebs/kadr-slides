import {
  Deck,
  PresentationTheme,
  SlideElement,
} from "@/types/presentation";

export const FONT_STACKS: Record<string, string> = {
  "Golos Text": 'var(--font-golos), "PT Sans", Arial, sans-serif',
  "Cormorant Garamond":
    'var(--font-cormorant), "PT Serif", Georgia, serif',
  Manrope: 'var(--font-manrope), "Golos Text", Arial, sans-serif',
  Montserrat: 'var(--font-montserrat), "Golos Text", Arial, sans-serif',
  "Playfair Display":
    'var(--font-playfair), "PT Serif", Georgia, serif',
  "IBM Plex Sans": 'var(--font-plex-sans), "PT Sans", Arial, sans-serif',
  "IBM Plex Mono": 'var(--font-plex-mono), "PT Mono", monospace',
  "PT Sans": 'var(--font-pt-sans), Arial, sans-serif',
};

export const AVAILABLE_FONT_NAMES = Object.keys(FONT_STACKS);

export function getFontStack(fontName: string): string {
  return FONT_STACKS[fontName] ?? FONT_STACKS["Golos Text"];
}

export const BUILTIN_THEMES: PresentationTheme[] = [
  {
    id: "editorial",
    name: "Редакция",
    description:
      "Журнальная антиква, тёплая слоновая бумага, тонкие колонтитулы и бордовый акцент.",
    palette: {
      bg: "#FAF8F4",
      surface: "#FFFFFF",
      surfaceAlt: "#F2EFE8",
      ink: "#191918",
      inkMuted: "#615F59",
      accent: "#9F1239",
      accentSoft: "#FCE7EE",
      border: "#DCD7CC",
      chartColors: ["#9F1239", "#1E3A5F", "#B45309", "#3F6212", "#475569"],
    },
    typography: {
      headingFont: "Cormorant Garamond",
      bodyFont: "Golos Text",
      monoFont: "IBM Plex Mono",
      headingWeight: 700,
      titleSize: 48,
      headingSize: 32,
      bodySize: 16,
      pdfFontRole: "serif",
    },
    geometry: {
      cardRadius: 2,
      elementRadius: 2,
      borderWidth: 1,
      shadowStyle: "none",
    },
    motif: "editorial-rule",
  },
  {
    id: "swiss",
    name: "Швейцарская сетка",
    description:
      "Жёсткая модульная сетка без скруглений, крупный гротеск и сигнальный красный блок.",
    palette: {
      bg: "#FFFFFF",
      surface: "#F7F7F7",
      surfaceAlt: "#ECECEC",
      ink: "#111111",
      inkMuted: "#555555",
      accent: "#DC2626",
      accentSoft: "#FEE2E2",
      border: "#111111",
      chartColors: ["#DC2626", "#111111", "#2563EB", "#D97706", "#525252"],
    },
    typography: {
      headingFont: "Manrope",
      bodyFont: "IBM Plex Sans",
      monoFont: "IBM Plex Mono",
      headingWeight: 800,
      titleSize: 44,
      headingSize: 30,
      bodySize: 15,
      pdfFontRole: "sans",
    },
    geometry: {
      cardRadius: 0,
      elementRadius: 0,
      borderWidth: 1.5,
      shadowStyle: "none",
    },
    motif: "swiss-bar",
  },
  {
    id: "midnight",
    name: "Ночной брифинг",
    description:
      "Глубокий тёмный сланец, золотистый шампанский акцент и рамочная композиция.",
    palette: {
      bg: "#0F172A",
      surface: "#1E293B",
      surfaceAlt: "#263449",
      ink: "#F8FAFC",
      inkMuted: "#94A3B8",
      accent: "#D4A853",
      accentSoft: "#2D2A24",
      border: "#334155",
      chartColors: ["#D4A853", "#38BDF8", "#34D399", "#F472B6", "#A78BFA"],
    },
    typography: {
      headingFont: "Montserrat",
      bodyFont: "PT Sans",
      monoFont: "IBM Plex Mono",
      headingWeight: 700,
      titleSize: 42,
      headingSize: 28,
      bodySize: 16,
      pdfFontRole: "sans",
    },
    geometry: {
      cardRadius: 8,
      elementRadius: 6,
      borderWidth: 1,
      shadowStyle: "subtle",
    },
    motif: "midnight-frame",
  },
  {
    id: "botanical",
    name: "Ботаника и бумага",
    description:
      "Шалфейно-льняная фактура, классический заголовочный сериф и скруглённые панели.",
    palette: {
      bg: "#F3F5F0",
      surface: "#FFFFFF",
      surfaceAlt: "#E5EAE0",
      ink: "#1B2A22",
      inkMuted: "#516358",
      accent: "#1B4332",
      accentSoft: "#DCE8DF",
      border: "#CBD5C9",
      chartColors: ["#1B4332", "#B45309", "#2D6A4F", "#52796F", "#7F5539"],
    },
    typography: {
      headingFont: "Playfair Display",
      bodyFont: "Golos Text",
      monoFont: "IBM Plex Mono",
      headingWeight: 700,
      titleSize: 44,
      headingSize: 30,
      bodySize: 16,
      pdfFontRole: "serif",
    },
    geometry: {
      cardRadius: 14,
      elementRadius: 10,
      borderWidth: 1,
      shadowStyle: "subtle",
    },
    motif: "botanical-band",
  },
  {
    id: "blueprint",
    name: "Инженерный чертёж",
    description:
      "Тёмно-синий чертёжный лист, моноширинные заголовки, угловые засечки и голубые контуры.",
    palette: {
      bg: "#0C1B2A",
      surface: "#12263A",
      surfaceAlt: "#17324D",
      ink: "#E6F1FA",
      inkMuted: "#8FB3D1",
      accent: "#38BDF8",
      accentSoft: "#163B59",
      border: "#254E70",
      chartColors: ["#38BDF8", "#FBBF24", "#34D399", "#FB7185", "#93C5FD"],
    },
    typography: {
      headingFont: "IBM Plex Mono",
      bodyFont: "IBM Plex Sans",
      monoFont: "IBM Plex Mono",
      headingWeight: 600,
      titleSize: 38,
      headingSize: 26,
      bodySize: 15,
      pdfFontRole: "mono",
    },
    geometry: {
      cardRadius: 3,
      elementRadius: 3,
      borderWidth: 1,
      shadowStyle: "crisp",
    },
    motif: "blueprint-grid",
  },
];

export function resolveTheme(
  themeId: string,
  customThemes: PresentationTheme[] = [],
  deckCustomTheme?: PresentationTheme
): PresentationTheme {
  if (deckCustomTheme && deckCustomTheme.id === themeId) {
    return deckCustomTheme;
  }
  const custom = customThemes.find((t) => t.id === themeId);
  if (custom) return custom;
  const builtin = BUILTIN_THEMES.find((t) => t.id === themeId);
  if (builtin) return builtin;
  return deckCustomTheme ?? BUILTIN_THEMES[0];
}

function recolorElement(el: SlideElement, theme: PresentationTheme): SlideElement {
  const { palette, typography, geometry } = theme;
  switch (el.type) {
    case "text": {
      const isHeading =
        el.role === "title" || el.role === "heading" || el.role === "quote";
      const isMetric = el.role === "metric";
      const isCaption = el.role === "caption" || el.role === "subtitle";
      const nextFont = isHeading
        ? typography.headingFont
        : isMetric
          ? typography.headingFont
          : typography.bodyFont;
      const nextColor = isMetric
        ? palette.accent
        : isCaption
          ? palette.inkMuted
          : palette.ink;
      return {
        ...el,
        fontFamily: nextFont,
        color: nextColor,
        backgroundColor: el.backgroundColor ? palette.surface : undefined,
        borderColor: el.borderColor ? palette.border : undefined,
        borderRadius:
          el.borderRadius !== undefined ? geometry.cardRadius : undefined,
      };
    }
    case "shape":
      return {
        ...el,
        fill:
          el.fill === "transparent"
            ? "transparent"
            : el.strokeWidth > 0 && el.shapeType !== "line"
              ? palette.surface
              : palette.accent,
        stroke: el.stroke === "transparent" ? "transparent" : palette.border,
        borderRadius:
          el.shapeType === "roundRect" ? geometry.cardRadius : el.borderRadius,
      };
    case "table":
      return {
        ...el,
        headerBg: palette.accent,
        headerColor: "#FFFFFF",
        cellBg: palette.surface,
        altRowBg: palette.surfaceAlt,
        textColor: palette.ink,
        borderColor: palette.border,
      };
    case "chart":
      return {
        ...el,
        series: el.series.map((s, idx) => ({
          ...s,
          color: palette.chartColors[idx % palette.chartColors.length],
        })),
      };
    case "diagram":
      return {
        ...el,
        nodes: el.nodes.map((node, idx) => ({
          ...node,
          color:
            idx === 0
              ? palette.accent
              : palette.chartColors[idx % palette.chartColors.length],
        })),
      };
    case "image":
      return {
        ...el,
        borderRadius: geometry.elementRadius,
      };
  }
}

export function applyThemeToDeck(
  deck: Deck,
  theme: PresentationTheme
): Deck {
  return {
    ...deck,
    themeId: theme.id,
    customTheme: theme.isCustom ? theme : undefined,
    updatedAt: new Date().toISOString(),
    slides: deck.slides.map((slide) => ({
      ...slide,
      background: undefined,
      elements: slide.elements.map((el) => recolorElement(el, theme)),
    })),
  };
}
