import { PresentationTheme, Slide } from "@/types/presentation";

export interface PptxDimensions {
  cx: number;
  cy: number;
}

export type ThemeColorMap = Record<string, string>;

export interface PptxThemeParseResult {
  theme: PresentationTheme;
  colorMap: ThemeColorMap;
}

export interface PptxImportResult {
  title: string;
  slides: Slide[];
  extractedTheme: PresentationTheme;
  plainText: string;
  warnings: string[];
}
