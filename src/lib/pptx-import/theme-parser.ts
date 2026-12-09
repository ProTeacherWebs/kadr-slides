import JSZip from "jszip";
import { PresentationTheme } from "@/types/presentation";
import { AVAILABLE_FONT_NAMES, BUILTIN_THEMES } from "@/lib/themes/presets";
import { createId } from "@/lib/utils";
import { PptxThemeParseResult, ThemeColorMap } from "./types";
import { parseXml, resolveColor, XmlNode } from "./xml-helpers";

function mapImportedFont(rawName?: string, fallback = "Golos Text"): string {
  if (!rawName) return fallback;
  const clean = rawName.trim();
  if (AVAILABLE_FONT_NAMES.includes(clean)) return clean;
  const lower = clean.toLowerCase();
  if (lower.includes("mono") || lower.includes("consolas") || lower.includes("courier")) {
    return "IBM Plex Mono";
  }
  if (lower.includes("serif") || lower.includes("georgia") || lower.includes("times")) {
    return "Playfair Display";
  }
  if (lower.includes("montserrat")) return "Montserrat";
  if (lower.includes("manrope")) return "Manrope";
  return fallback;
}

export async function parsePptxTheme(
  zip: JSZip,
  fileName: string
): Promise<PptxThemeParseResult> {
  const defaultMap: ThemeColorMap = {
    dk1: "#16181A",
    lt1: "#FFFFFF",
    dk2: "#334155",
    lt2: "#F2F3F0",
    accent1: "#1A56DB",
    accent2: "#0E7490",
    accent3: "#B45309",
    accent4: "#15803D",
    accent5: "#9F1239",
    accent6: "#475569",
    tx1: "#16181A",
    bg1: "#FFFFFF",
    tx2: "#334155",
    bg2: "#F2F3F0",
  };

  const themeFile = zip.file("ppt/theme/theme1.xml");
  if (!themeFile) {
    const base = BUILTIN_THEMES[0];
    return {
      colorMap: defaultMap,
      theme: {
        ...base,
        id: createId("pptx_theme"),
        name: `Импорт: ${fileName.replace(/\.pptx$/i, "").slice(0, 24)}`,
        description: "Тема извлечена из PPTX",
        isCustom: true,
      },
    };
  }

  const xmlText = await themeFile.async("string");
  const parsed = parseXml(xmlText);
  const themeEl = parsed["a:theme"] as XmlNode | undefined;
  const themeElements = themeEl?.["a:themeElements"] as XmlNode | undefined;
  const clrScheme = themeElements?.["a:clrScheme"] as XmlNode | undefined;
  const fontScheme = themeElements?.["a:fontScheme"] as XmlNode | undefined;

  const colorMap: ThemeColorMap = { ...defaultMap };
  const keys = [
    "dk1",
    "lt1",
    "dk2",
    "lt2",
    "accent1",
    "accent2",
    "accent3",
    "accent4",
    "accent5",
    "accent6",
  ];

  if (clrScheme) {
    for (const key of keys) {
      const slot = clrScheme[`a:${key}`];
      const resolved = resolveColor(slot, colorMap);
      if (resolved) colorMap[key] = resolved;
    }
    colorMap.tx1 = colorMap.dk1;
    colorMap.bg1 = colorMap.lt1;
    colorMap.tx2 = colorMap.dk2;
    colorMap.bg2 = colorMap.lt2;
  }

  const majorLatin = (
    (fontScheme?.["a:majorFont"] as XmlNode | undefined)?.["a:latin"] as
      | XmlNode
      | undefined
  )?.["@_typeface"] as string | undefined;
  const minorLatin = (
    (fontScheme?.["a:minorFont"] as XmlNode | undefined)?.["a:latin"] as
      | XmlNode
      | undefined
  )?.["@_typeface"] as string | undefined;

  const headingFont = mapImportedFont(majorLatin, "Manrope");
  const bodyFont = mapImportedFont(minorLatin, "Golos Text");

  const theme: PresentationTheme = {
    id: createId("pptx_theme"),
    name: `PPTX: ${fileName.replace(/\.pptx$/i, "").slice(0, 26)}`,
    description: "Оригинальная палитра и типографика из PPTX-файла",
    isCustom: true,
    palette: {
      bg: colorMap.lt1,
      surface: colorMap.lt1,
      surfaceAlt: colorMap.lt2,
      ink: colorMap.dk1,
      inkMuted: colorMap.dk2,
      accent: colorMap.accent1,
      accentSoft: colorMap.lt2,
      border: colorMap.dk2,
      chartColors: [
        colorMap.accent1,
        colorMap.accent2,
        colorMap.accent3,
        colorMap.accent4,
        colorMap.accent5,
      ],
    },
    typography: {
      headingFont,
      bodyFont,
      monoFont: "IBM Plex Mono",
      headingWeight: 700,
      titleSize: 40,
      headingSize: 28,
      bodySize: 16,
      pdfFontRole: "sans",
    },
    geometry: {
      cardRadius: 4,
      elementRadius: 4,
      borderWidth: 1,
      shadowStyle: "none",
    },
    motif: "editorial-rule",
  };

  return { theme, colorMap };
}
