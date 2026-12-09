import PptxGenJS from "pptxgenjs";
import {
  ChartElement,
  Deck,
  DiagramElement,
  PresentationTheme,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  ShapeElement,
  Slide,
  TableElement,
  TextElement,
} from "@/types/presentation";

const PPTX_W = 10;
const PPTX_H = 5.625;

function toInX(px: number): number {
  return Number(((px / SLIDE_WIDTH) * PPTX_W).toFixed(4));
}

function toInY(px: number): number {
  return Number(((px / SLIDE_HEIGHT) * PPTX_H).toFixed(4));
}

function toPt(px: number): number {
  return Math.max(8, Math.round(px * 0.75));
}

function toHex(color: string | undefined, fallback = "16181A"): string {
  const clean = (color || fallback).replace("#", "").trim();
  if (/^[0-9A-Fa-f]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^[0-9A-Fa-f]{3}$/.test(clean)) {
    return clean
      .split("")
      .map((c) => c + c)
      .join("")
      .toUpperCase();
  }
  return fallback;
}

function mapPptxFont(fontName: string): string {
  const lower = fontName.toLowerCase();
  if (lower.includes("mono")) return "PT Mono";
  if (
    lower.includes("cormorant") ||
    lower.includes("playfair") ||
    lower.includes("serif")
  ) {
    return "PT Serif";
  }
  return "PT Sans";
}

function addMotifShapes(
  pptx: PptxGenJS,
  pptxSlide: PptxGenJS.Slide,
  slide: Slide,
  theme: PresentationTheme,
  slideIdx: number,
  totalSlides: number
) {
  if (slide.background?.color) return;

  const borderHex = toHex(theme.palette.border);
  const accentHex = toHex(theme.palette.accent);
  const mutedHex = toHex(theme.palette.inkMuted);

  switch (theme.motif) {
    case "editorial-rule":
      pptxSlide.addShape(pptx.ShapeType.line, {
        x: toInX(48),
        y: toInY(22),
        w: toInX(SLIDE_WIDTH - 96),
        h: 0,
        line: { color: borderHex, width: 0.75 },
      });
      pptxSlide.addShape(pptx.ShapeType.line, {
        x: toInX(48),
        y: toInY(SLIDE_HEIGHT - 24),
        w: toInX(SLIDE_WIDTH - 96),
        h: 0,
        line: { color: borderHex, width: 0.75 },
      });
      break;
    case "swiss-bar":
      pptxSlide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: toInX(12),
        h: PPTX_H,
        fill: { color: accentHex },
        line: { type: "none" },
      });
      break;
    case "midnight-frame":
    case "blueprint-grid":
      pptxSlide.addShape(pptx.ShapeType.rect, {
        x: toInX(16),
        y: toInY(16),
        w: toInX(SLIDE_WIDTH - 32),
        h: toInY(SLIDE_HEIGHT - 32),
        fill: { type: "none" },
        line: { color: borderHex, width: 0.75 },
      });
      break;
    case "botanical-band":
      pptxSlide.addShape(pptx.ShapeType.rect, {
        x: 0,
        y: 0,
        w: PPTX_W,
        h: toInY(10),
        fill: { color: accentHex },
        line: { type: "none" },
      });
      break;
  }

  pptxSlide.addText(
    `${String(slideIdx + 1).padStart(2, "0")} / ${String(totalSlides).padStart(
      2,
      "0"
    )}`,
    {
      x: toInX(SLIDE_WIDTH - 140),
      y: toInY(SLIDE_HEIGHT - 22),
      w: toInX(92),
      h: toInY(18),
      fontFace: "PT Mono",
      fontSize: 8,
      color: mutedHex,
      align: "right",
    }
  );
}

function addTextElement(
  pptxSlide: PptxGenJS.Slide,
  el: TextElement,
  theme: PresentationTheme
) {
  const fontFace = mapPptxFont(el.fontFamily);
  const lines = el.text.split(/\r?\n/);

  const runs: PptxGenJS.TextProps[] = el.bullets
    ? lines
        .filter((l) => l.trim().length > 0)
        .map((line) => ({
          text: line,
          options: {
            bullet: true,
            breakLine: true,
            fontFace,
            fontSize: toPt(el.fontSize),
            bold: el.fontWeight >= 600,
            italic: Boolean(el.italic),
            underline: el.underline ? { style: "sng" as const } : undefined,
            color: toHex(el.color, toHex(theme.palette.ink)),
          },
        }))
    : lines.map((line, idx) => ({
        text: line || " ",
        options: {
          breakLine: idx < lines.length - 1,
          fontFace,
          fontSize: toPt(el.fontSize),
          bold: el.fontWeight >= 600,
          italic: Boolean(el.italic),
          underline: el.underline ? { style: "sng" as const } : undefined,
          color: toHex(el.color, toHex(theme.palette.ink)),
        },
      }));

  pptxSlide.addText(runs, {
    x: toInX(el.x),
    y: toInY(el.y),
    w: toInX(el.w),
    h: toInY(el.h),
    align: el.align,
    valign: "top",
    margin: Math.max(2, Math.round((el.padding ?? 6) * 0.75)),
    fill:
      el.backgroundColor && el.backgroundColor !== "transparent"
        ? { color: toHex(el.backgroundColor) }
        : undefined,
    line:
      el.borderColor && el.borderColor !== "transparent"
        ? { color: toHex(el.borderColor), width: 0.75 }
        : undefined,
    wrap: true,
  });
}

function addShapeElement(
  pptx: PptxGenJS,
  pptxSlide: PptxGenJS.Slide,
  el: ShapeElement
) {
  const shapeMap = {
    rect: pptx.ShapeType.rect,
    roundRect: pptx.ShapeType.roundRect,
    ellipse: pptx.ShapeType.ellipse,
    line: pptx.ShapeType.line,
    arrow: pptx.ShapeType.rightArrow,
  };

  pptxSlide.addShape(shapeMap[el.shapeType], {
    x: toInX(el.x),
    y: toInY(el.y),
    w: toInX(el.w),
    h: el.shapeType === "line" ? 0 : toInY(el.h),
    fill:
      el.fill && el.fill !== "transparent"
        ? { color: toHex(el.fill) }
        : { type: "none" },
    line:
      el.stroke && el.stroke !== "transparent" && el.strokeWidth > 0
        ? { color: toHex(el.stroke), width: Math.max(0.75, el.strokeWidth) }
        : { type: "none" },
  });
}

function addTableElement(
  pptxSlide: PptxGenJS.Slide,
  el: TableElement,
  theme: PresentationTheme
) {
  const fontFace = mapPptxFont(theme.typography.bodyFont);
  const headerCells: PptxGenJS.TableCell[] = el.headers.map((h) => ({
    text: h,
    options: {
      fill: { color: toHex(el.headerBg) },
      color: toHex(el.headerColor, "FFFFFF"),
      bold: true,
      fontFace,
      fontSize: toPt(el.fontSize),
      align: "left" as const,
      valign: "middle" as const,
    },
  }));

  const bodyRows: PptxGenJS.TableRow[] = el.rows.map((row, rIdx) =>
    el.headers.map((_, cIdx) => ({
      text: row[cIdx] ?? "",
      options: {
        fill: {
          color: toHex(rIdx % 2 === 0 ? el.cellBg : el.altRowBg),
        },
        color: toHex(el.textColor),
        fontFace,
        fontSize: toPt(el.fontSize),
        align: "left" as const,
        valign: "top" as const,
      },
    }))
  );

  pptxSlide.addTable([headerCells, ...bodyRows], {
    x: toInX(el.x),
    y: toInY(el.y),
    w: toInX(el.w),
    h: toInY(el.h),
    border: { type: "solid", pt: 0.75, color: toHex(el.borderColor) },
    margin: 4,
  });
}

function addChartElement(
  pptxSlide: PptxGenJS.Slide,
  el: ChartElement,
  theme: PresentationTheme
) {
  const typeMap: Record<ChartElement["chartType"], PptxGenJS.CHART_NAME> = {
    bar: "bar",
    line: "line",
    area: "area",
    pie: "pie",
    donut: "doughnut",
  };

  const labels = el.labels.length > 0 ? el.labels : ["Категория"];
  const series =
    el.series.length > 0
      ? el.series
      : [{ name: "Значение", values: [1], color: theme.palette.accent }];

  const chartData = series.map((s) => ({
    name: s.name,
    labels,
    values: labels.map((_, idx) => s.values[idx] ?? 0),
  }));

  const chartColors =
    el.chartType === "pie" || el.chartType === "donut"
      ? labels.map((_, idx) =>
          toHex(
            theme.palette.chartColors[idx % theme.palette.chartColors.length]
          )
        )
      : series.map((s, idx) =>
          toHex(
            s.color ||
              theme.palette.chartColors[idx % theme.palette.chartColors.length]
          )
        );

  pptxSlide.addChart(typeMap[el.chartType], chartData, {
    x: toInX(el.x),
    y: toInY(el.y),
    w: toInX(el.w),
    h: toInY(el.h),
    barDir: "col",
    showTitle: Boolean(el.title),
    title: el.title || "",
    titleColor: toHex(theme.palette.ink),
    titleFontFace: mapPptxFont(theme.typography.headingFont),
    titleFontSize: 11,
    showLegend: el.showLegend,
    legendPos: "b",
    legendColor: toHex(theme.palette.inkMuted),
    showValue: el.showValues,
    chartColors,
    catAxisLabelColor: toHex(theme.palette.inkMuted),
    valAxisLabelColor: toHex(theme.palette.inkMuted),
    valGridLine: { color: toHex(theme.palette.border), style: "dash", size: 0.5 },
  });
}

function addDiagramElement(
  pptx: PptxGenJS,
  pptxSlide: PptxGenJS.Slide,
  el: DiagramElement,
  theme: PresentationTheme
) {
  pptxSlide.addShape(pptx.ShapeType.roundRect, {
    x: toInX(el.x),
    y: toInY(el.y),
    w: toInX(el.w),
    h: toInY(el.h),
    fill: { color: toHex(theme.palette.surface) },
    line: { color: toHex(theme.palette.border), width: 0.75 },
  });

  const nodes = el.nodes;
  if (nodes.length === 0) return;

  const padX = 24;
  const padY = el.title ? 40 : 22;
  const usableW = el.w - padX * 2;
  const usableH = el.h - padY - 20;
  const count = nodes.length;
  const gap = Math.min(28, Math.max(12, usableW * 0.04));
  const nw = Math.max(84, (usableW - (count - 1) * gap) / count);
  const nh = Math.min(124, Math.max(68, usableH * 0.56));
  const startX = el.x + (el.w - (nw * count + gap * (count - 1))) / 2;
  const nodeY = el.y + padY + (usableH - nh) / 2;

  const posMap = new Map<string, { x: number; y: number; w: number; h: number }>();
  nodes.forEach((n, idx) => {
    posMap.set(n.id, {
      x: startX + idx * (nw + gap),
      y: nodeY,
      w: nw,
      h: nh,
    });
  });

  const edges =
    el.edges.length > 0
      ? el.edges
      : nodes.slice(0, -1).map((n, idx) => ({
          from: n.id,
          to: nodes[idx + 1].id,
        }));

  edges.forEach((edge) => {
    const from = posMap.get(edge.from);
    const to = posMap.get(edge.to);
    if (!from || !to) return;
    pptxSlide.addShape(pptx.ShapeType.line, {
      x: toInX(from.x + from.w),
      y: toInY(from.y + from.h / 2),
      w: toInX(Math.max(4, to.x - (from.x + from.w))),
      h: 0,
      line: {
        color: toHex(theme.palette.inkMuted),
        width: 1.25,
        endArrowType: "triangle",
      },
    });
  });

  nodes.forEach((n, idx) => {
    const box = posMap.get(n.id)!;
    const nodeColor = toHex(
      n.color ||
        theme.palette.chartColors[idx % theme.palette.chartColors.length]
    );
    const labelText = n.sublabel ? `${n.label}\n${n.sublabel}` : n.label;
    pptxSlide.addText(
      [
        {
          text: n.label,
          options: {
            bold: true,
            fontFace: mapPptxFont(theme.typography.headingFont),
            fontSize: 10,
            color: toHex(theme.palette.ink),
            breakLine: Boolean(n.sublabel),
          },
        },
        ...(n.sublabel
          ? [
              {
                text: n.sublabel,
                options: {
                  fontFace: mapPptxFont(theme.typography.bodyFont),
                  fontSize: 8.5,
                  color: toHex(theme.palette.inkMuted),
                },
              },
            ]
          : []),
      ],
      {
        shape: pptx.ShapeType.roundRect,
        x: toInX(box.x),
        y: toInY(box.y),
        w: toInX(box.w),
        h: toInY(box.h),
        fill: { color: toHex(theme.palette.bg) },
        line: { color: nodeColor, width: 1.5 },
        align: "center",
        valign: "middle",
        wrap: true,
        objectName: labelText.slice(0, 20),
      }
    );
  });
}

export async function exportDeckToPptx(
  deck: Deck,
  theme: PresentationTheme
): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_16x9";
  pptx.title = deck.title || "Презентация Кадр";
  pptx.author = "Кадр — AI-студия презентаций";

  deck.slides.forEach((slide, slideIdx) => {
    const pptxSlide = pptx.addSlide();
    const bgColor = slide.background?.color || theme.palette.bg;
    pptxSlide.background = { color: toHex(bgColor) };

    if (slide.notes) {
      pptxSlide.addNotes(slide.notes);
    }

    addMotifShapes(pptx, pptxSlide, slide, theme, slideIdx, deck.slides.length);

    for (const el of slide.elements) {
      switch (el.type) {
        case "shape":
          addShapeElement(pptx, pptxSlide, el);
          break;
        case "text":
          addTextElement(pptxSlide, el, theme);
          break;
        case "table":
          addTableElement(pptxSlide, el, theme);
          break;
        case "chart":
          addChartElement(pptxSlide, el, theme);
          break;
        case "diagram":
          addDiagramElement(pptx, pptxSlide, el, theme);
          break;
        case "image":
          if (/^data:image\/(png|jpe?g|gif);base64,/i.test(el.src)) {
            pptxSlide.addImage({
              data: el.src,
              x: toInX(el.x),
              y: toInY(el.y),
              w: toInX(el.w),
              h: toInY(el.h),
            });
          } else {
            pptxSlide.addShape(pptx.ShapeType.rect, {
              x: toInX(el.x),
              y: toInY(el.y),
              w: toInX(el.w),
              h: toInY(el.h),
              fill: { color: toHex(theme.palette.surfaceAlt) },
              line: { color: toHex(theme.palette.border), width: 0.75 },
            });
          }
          break;
      }
    }
  });

  const out = await pptx.write({ outputType: "nodebuffer" });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as Uint8Array);
}
