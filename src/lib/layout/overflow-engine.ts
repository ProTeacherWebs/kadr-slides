import {
  MAX_SLIDES,
  PresentationTheme,
  Slide,
  SlideLayoutId,
  TextElement,
  TextRole,
} from "@/types/presentation";
import { createId } from "@/lib/utils";

export interface OverflowCheckResult {
  overflows: boolean;
  estimatedHeight: number;
  availableHeight: number;
  lineCount: number;
  suggestedFontSize: number;
}

const MIN_FONT_BY_ROLE: Record<TextRole, number> = {
  title: 26,
  heading: 22,
  metric: 28,
  quote: 18,
  subtitle: 14,
  body: 13,
  caption: 11,
};

function getAvgCharWidthFactor(fontFamily: string): number {
  const lower = fontFamily.toLowerCase();
  if (lower.includes("mono")) return 0.62;
  if (lower.includes("cormorant")) return 0.49;
  if (lower.includes("playfair")) return 0.54;
  if (lower.includes("montserrat") || lower.includes("manrope")) return 0.58;
  return 0.55;
}

function countWrappedLines(
  text: string,
  fontSize: number,
  maxWidthPx: number,
  charFactor: number,
  isBold: boolean,
  hasBullets: boolean
): string[] {
  const effectiveCharWidth = fontSize * charFactor * (isBold ? 1.05 : 1);
  const bulletIndent = hasBullets ? fontSize * 1.15 : 0;
  const usableWidth = Math.max(40, maxWidthPx - bulletIndent);
  const maxCharsPerLine = Math.max(6, Math.floor(usableWidth / effectiveCharWidth));

  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        if (word.length > maxCharsPerLine) {
          // Only break a single unbreakable token if it literally exceeds container width
          for (let i = 0; i < word.length; i += maxCharsPerLine) {
            lines.push(word.slice(i, i + maxCharsPerLine));
          }
          current = "";
        } else {
          current = word;
        }
      } else if (current.length + 1 + word.length <= maxCharsPerLine) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) {
      lines.push(current);
    }
  }
  return lines;
}

export function estimateTextMetrics(el: TextElement): {
  lines: string[];
  estimatedHeight: number;
  availableHeight: number;
} {
  const padding = el.padding ?? 6;
  const innerWidth = Math.max(40, el.w - padding * 2);
  const charFactor = getAvgCharWidthFactor(el.fontFamily);
  const isBold = el.fontWeight >= 600;
  const lines = countWrappedLines(
    el.text,
    el.fontSize,
    innerWidth,
    charFactor,
    isBold,
    Boolean(el.bullets)
  );
  const paragraphCount = Math.max(0, el.text.split(/\r?\n/).length - 1);
  const paragraphSpacing = el.bullets ? paragraphCount * 4 : paragraphCount * 2;
  const estimatedHeight =
    lines.length * el.fontSize * el.lineHeight + padding * 2 + paragraphSpacing;

  return {
    lines,
    estimatedHeight,
    availableHeight: el.h,
  };
}

export function checkElementOverflow(el: TextElement): OverflowCheckResult {
  const metrics = estimateTextMetrics(el);
  const minFont = MIN_FONT_BY_ROLE[el.role ?? "body"];
  let suggested = el.fontSize;

  if (metrics.estimatedHeight > metrics.availableHeight) {
    let probeSize = el.fontSize;
    while (probeSize > minFont) {
      probeSize -= 1;
      const probeMetrics = estimateTextMetrics({ ...el, fontSize: probeSize });
      if (probeMetrics.estimatedHeight <= el.h) {
        suggested = probeSize;
        break;
      }
      suggested = probeSize;
    }
  }

  return {
    overflows: metrics.estimatedHeight > metrics.availableHeight + 2,
    estimatedHeight: Math.ceil(metrics.estimatedHeight),
    availableHeight: Math.floor(metrics.availableHeight),
    lineCount: metrics.lines.length,
    suggestedFontSize: suggested,
  };
}

export function fitTextElement(el: TextElement): {
  element: TextElement;
  changed: boolean;
  stillOverflows: boolean;
} {
  const minFont = MIN_FONT_BY_ROLE[el.role ?? "body"];
  let current: TextElement = { ...el };
  let check = checkElementOverflow(current);
  let changed = false;

  while (check.overflows && current.fontSize > minFont) {
    current = { ...current, fontSize: current.fontSize - 1 };
    changed = true;
    check = checkElementOverflow(current);
  }

  if (check.overflows && current.lineHeight > 1.2) {
    current = { ...current, lineHeight: 1.2 };
    changed = true;
    check = checkElementOverflow(current);
  }

  return {
    element: current,
    changed,
    stillOverflows: check.overflows,
  };
}

function splitLongText(text: string, ratio: number): [string, string] | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length >= 4) {
    const splitIdx = Math.max(2, Math.min(lines.length - 1, Math.floor(lines.length * ratio)));
    return [lines.slice(0, splitIdx).join("\n"), lines.slice(splitIdx).join("\n")];
  }

  const words = text.trim().split(/\s+/);
  if (words.length >= 24) {
    const splitIdx = Math.max(10, Math.min(words.length - 8, Math.floor(words.length * ratio)));
    return [words.slice(0, splitIdx).join(" "), words.slice(splitIdx).join(" ")];
  }

  return null;
}

export function enforceSlideOverflowGuard(
  slide: Slide,
  theme: PresentationTheme,
  options: {
    maxTotalSlides: number;
    currentTotalSlides: number;
    reflowFn?: (slide: Slide, layout: SlideLayoutId, theme: PresentationTheme) => Slide;
  }
): Slide[] {
  let adapted = false;
  let workingSlide: Slide = {
    ...slide,
    elements: slide.elements.map((el) => {
      if (el.type !== "text") return el;
      const fitted = fitTextElement(el);
      if (fitted.changed) adapted = true;
      return fitted.element;
    }),
  };

  let overflowingElements = workingSlide.elements.filter(
    (el): el is TextElement => el.type === "text" && checkElementOverflow(el).overflows
  );

  // Level 2: Switch dense multi-column layouts to a roomier layout if overflow persists
  if (
    overflowingElements.length > 0 &&
    options.reflowFn &&
    (workingSlide.layout === "three-column" ||
      workingSlide.layout === "image-split" ||
      workingSlide.layout === "comparison")
  ) {
    const targetLayout: SlideLayoutId =
      workingSlide.layout === "three-column" ? "two-column" : "two-column";
    const reflowed = options.reflowFn(workingSlide, targetLayout, theme);
    adapted = true;
    workingSlide = {
      ...reflowed,
      elements: reflowed.elements.map((el) => {
        if (el.type !== "text") return el;
        return fitTextElement(el).element;
      }),
    };
    overflowingElements = workingSlide.elements.filter(
      (el): el is TextElement => el.type === "text" && checkElementOverflow(el).overflows
    );
  }

  // Level 3: Split remaining overflowing body block onto a continuation slide
  if (
    overflowingElements.length > 0 &&
    options.currentTotalSlides < options.maxTotalSlides
  ) {
    const primaryOverflow =
      overflowingElements.find((el) => el.role === "body" || !el.role) ??
      overflowingElements[0];
    const metrics = checkElementOverflow(primaryOverflow);
    const ratio = Math.max(0.4, Math.min(0.75, metrics.availableHeight / metrics.estimatedHeight));
    const split = splitLongText(primaryOverflow.text, ratio);

    if (split) {
      const [firstPart, secondPart] = split;
      const primarySlide: Slide = {
        ...workingSlide,
        overflowAdapted: true,
        elements: workingSlide.elements.map((el) =>
          el.id === primaryOverflow.id && el.type === "text"
            ? fitTextElement({ ...el, text: firstPart }).element
            : el
        ),
      };

      const continuationTitle = workingSlide.title.includes("(продолжение)")
        ? workingSlide.title
        : `${workingSlide.title} (продолжение)`;

      const continuationSlide: Slide = {
        id: createId("slide"),
        layout: "freeform",
        title: continuationTitle,
        notes: workingSlide.notes,
        overflowAdapted: true,
        elements: [
          {
            id: createId("el"),
            type: "text",
            role: "heading",
            x: 48,
            y: 44,
            w: 864,
            h: 56,
            text: continuationTitle,
            fontFamily: theme.typography.headingFont,
            fontSize: theme.typography.headingSize,
            fontWeight: theme.typography.headingWeight as 600 | 700 | 800,
            color: theme.palette.ink,
            align: "left",
            lineHeight: 1.2,
          },
          fitTextElement({
            id: createId("el"),
            type: "text",
            role: "body",
            x: 48,
            y: 116,
            w: 864,
            h: 376,
            text: secondPart,
            fontFamily: theme.typography.bodyFont,
            fontSize: theme.typography.bodySize,
            fontWeight: 400,
            color: theme.palette.ink,
            align: "left",
            lineHeight: 1.45,
            bullets: primaryOverflow.bullets,
          }).element,
        ],
      };

      return [primarySlide, continuationSlide];
    }
  }

  return [{ ...workingSlide, overflowAdapted: adapted || workingSlide.overflowAdapted }];
}

export function enforceDeckOverflowGuard(
  slides: Slide[],
  theme: PresentationTheme,
  maxTotalSlides = MAX_SLIDES,
  reflowFn?: (slide: Slide, layout: SlideLayoutId, theme: PresentationTheme) => Slide
): Slide[] {
  const result: Slide[] = [];
  for (const slide of slides) {
    const guarded = enforceSlideOverflowGuard(slide, theme, {
      maxTotalSlides,
      currentTotalSlides: result.length + (slides.length - result.length),
      reflowFn,
    });
    for (const s of guarded) {
      if (result.length < maxTotalSlides) {
        result.push(s);
      }
    }
  }
  return result;
}
