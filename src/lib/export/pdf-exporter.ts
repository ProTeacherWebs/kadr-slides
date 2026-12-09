import fs from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import {
  ChartElement,
  Deck,
  DiagramElement,
  ImageElement,
  PresentationTheme,
  SLIDE_HEIGHT,
  SLIDE_WIDTH,
  ShapeElement,
  Slide,
  TableElement,
  TextElement,
} from "@/types/presentation";

interface EmbeddedFontBundle {
  sansRegular: PDFFont;
  sansBold: PDFFont;
  serifRegular: PDFFont;
  serifBold: PDFFont;
  monoRegular: PDFFont;
}

function parseHexRgb(hex: string) {
  const clean = (hex || "#16181A").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9A-Fa-f]{6}$/.test(full)) {
    return rgb(0.09, 0.09, 0.1);
  }
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function pdfY(y: number, h = 0): number {
  return SLIDE_HEIGHT - y - h;
}

function sanitizeForFont(text: string, font: PDFFont): string {
  const normalized = text.replace(/\t/g, "  ").replace(/\u00A0/g, " ");
  let out = "";
  for (const ch of normalized) {
    if (ch === "\n" || ch === "\r") {
      out += ch;
      continue;
    }
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      out += " ";
    }
  }
  return out;
}

function wrapTextForPdf(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizeForFont(text, font);
  const paragraphs = safe.split(/\r?\n/);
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
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
          current = word;
        } else {
          // Only split a single oversized token
          let chunk = "";
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function pickFont(
  el: { fontFamily?: string; fontWeight?: number },
  theme: PresentationTheme,
  bundle: EmbeddedFontBundle
): PDFFont {
  const family = (el.fontFamily || theme.typography.bodyFont).toLowerCase();
  const bold = (el.fontWeight ?? 400) >= 600;

  if (family.includes("mono")) return bundle.monoRegular;
  if (
    family.includes("cormorant") ||
    family.includes("playfair") ||
    family.includes("serif")
  ) {
    return bold ? bundle.serifBold : bundle.serifRegular;
  }
  return bold ? bundle.sansBold : bundle.sansRegular;
}

function drawBackdropAndMotif(
  page: PDFPage,
  slide: Slide,
  theme: PresentationTheme,
  slideIndex: number,
  totalSlides: number,
  bundle: EmbeddedFontBundle
) {
  const bgHex = slide.background?.color || theme.palette.bg;
  page.drawRectangle({
    x: 0,
    y: 0,
    width: SLIDE_WIDTH,
    height: SLIDE_HEIGHT,
    color: parseHexRgb(bgHex),
  });

  if (!slide.background?.color) {
    const borderRgb = parseHexRgb(theme.palette.border);
    const accentRgb = parseHexRgb(theme.palette.accent);
    const mutedRgb = parseHexRgb(theme.palette.inkMuted);

    switch (theme.motif) {
      case "editorial-rule":
        page.drawLine({
          start: { x: 48, y: pdfY(22) },
          end: { x: SLIDE_WIDTH - 48, y: pdfY(22) },
          thickness: 1,
          color: borderRgb,
        });
        page.drawLine({
          start: { x: 48, y: pdfY(SLIDE_HEIGHT - 24) },
          end: { x: SLIDE_WIDTH - 48, y: pdfY(SLIDE_HEIGHT - 24) },
          thickness: 1,
          color: borderRgb,
        });
        break;
      case "swiss-bar":
        page.drawRectangle({
          x: 0,
          y: 0,
          width: 12,
          height: SLIDE_HEIGHT,
          color: accentRgb,
        });
        page.drawLine({
          start: { x: 32, y: pdfY(22) },
          end: { x: SLIDE_WIDTH - 48, y: pdfY(22) },
          thickness: 1.5,
          color: borderRgb,
        });
        break;
      case "midnight-frame":
      case "blueprint-grid":
        page.drawRectangle({
          x: 16,
          y: 16,
          width: SLIDE_WIDTH - 32,
          height: SLIDE_HEIGHT - 32,
          borderColor: borderRgb,
          borderWidth: 1,
        });
        break;
      case "botanical-band":
        page.drawRectangle({
          x: 0,
          y: pdfY(0, 10),
          width: SLIDE_WIDTH,
          height: 10,
          color: accentRgb,
        });
        break;
    }

    const indexText = `${String(slideIndex + 1).padStart(2, "0")} / ${String(
      totalSlides
    ).padStart(2, "0")}`;
    const idxW = bundle.monoRegular.widthOfTextAtSize(indexText, 10);
    page.drawText(indexText, {
      x: SLIDE_WIDTH - 48 - idxW,
      y: 10,
      size: 10,
      font: bundle.monoRegular,
      color: mutedRgb,
    });
  }
}

function drawTextElement(
  page: PDFPage,
  el: TextElement,
  theme: PresentationTheme,
  bundle: EmbeddedFontBundle
) {
  if (el.backgroundColor && el.backgroundColor !== "transparent") {
    page.drawRectangle({
      x: el.x,
      y: pdfY(el.y, el.h),
      width: el.w,
      height: el.h,
      color: parseHexRgb(el.backgroundColor),
      borderColor: el.borderColor ? parseHexRgb(el.borderColor) : undefined,
      borderWidth: el.borderColor ? 1 : 0,
    });
  } else if (el.borderColor && el.borderColor !== "transparent") {
    page.drawRectangle({
      x: el.x,
      y: pdfY(el.y, el.h),
      width: el.w,
      height: el.h,
      borderColor: parseHexRgb(el.borderColor),
      borderWidth: 1,
    });
  }

  const font = pickFont(el, theme, bundle);
  const pad = el.padding ?? 6;
  const maxW = Math.max(24, el.w - pad * 2);
  const rawParagraphs = el.text.split(/\r?\n/);

  const renderedLines: { text: string; isBulletStart: boolean }[] = [];
  for (const para of rawParagraphs) {
    const wrapped = wrapTextForPdf(
      para,
      font,
      el.fontSize,
      el.bullets ? Math.max(20, maxW - el.fontSize * 0.9) : maxW
    );
    wrapped.forEach((line, idx) => {
      renderedLines.push({
        text: line,
        isBulletStart: Boolean(el.bullets && idx === 0 && line.length > 0),
      });
    });
  }

  const lineStep = el.fontSize * el.lineHeight;
  let cursorTop = el.y + pad + el.fontSize * 0.85;
  const textColor = parseHexRgb(el.color);
  const accentColor = parseHexRgb(theme.palette.accent);

  for (const item of renderedLines) {
    if (cursorTop > el.y + el.h - 2) break;
    const drawText = sanitizeForFont(item.text, font);
    const bulletOffset = el.bullets ? el.fontSize * 0.85 : 0;

    if (item.isBulletStart) {
      page.drawText("•", {
        x: el.x + pad,
        y: pdfY(cursorTop),
        size: el.fontSize,
        font,
        color: accentColor,
      });
    }

    let drawX = el.x + pad + bulletOffset;
    if (drawText) {
      const textW = font.widthOfTextAtSize(drawText, el.fontSize);
      if (el.align === "center") {
        drawX = el.x + Math.max(pad, (el.w - textW) / 2);
      } else if (el.align === "right") {
        drawX = el.x + Math.max(pad, el.w - pad - textW);
      }

      page.drawText(drawText, {
        x: drawX,
        y: pdfY(cursorTop),
        size: el.fontSize,
        font,
        color: textColor,
      });

      if (el.underline) {
        page.drawLine({
          start: { x: drawX, y: pdfY(cursorTop + 2) },
          end: { x: drawX + textW, y: pdfY(cursorTop + 2) },
          thickness: 1,
          color: textColor,
        });
      }
    }

    cursorTop += lineStep;
  }
}

function drawShapeElement(page: PDFPage, el: ShapeElement) {
  const hasFill = el.fill && el.fill !== "transparent";
  const hasStroke = el.stroke && el.stroke !== "transparent" && el.strokeWidth > 0;
  const opacity = el.opacity ?? 1;

  if (el.shapeType === "line") {
    page.drawLine({
      start: { x: el.x, y: pdfY(el.y + el.h / 2) },
      end: { x: el.x + el.w, y: pdfY(el.y + el.h / 2) },
      thickness: Math.max(1, el.strokeWidth || 2),
      color: parseHexRgb(hasStroke ? el.stroke : el.fill),
      opacity,
    });
    return;
  }

  if (el.shapeType === "ellipse") {
    page.drawEllipse({
      x: el.x + el.w / 2,
      y: pdfY(el.y, el.h) + el.h / 2,
      xScale: el.w / 2,
      yScale: el.h / 2,
      color: hasFill ? parseHexRgb(el.fill) : undefined,
      borderColor: hasStroke ? parseHexRgb(el.stroke) : undefined,
      borderWidth: hasStroke ? el.strokeWidth : 0,
      opacity,
    });
    return;
  }

  if (el.shapeType === "arrow") {
    const svgPath = `M 0 ${el.h * 0.35} L ${el.w * 0.72} ${el.h * 0.35} L ${
      el.w * 0.72
    } 0 L ${el.w} ${el.h * 0.5} L ${el.w * 0.72} ${el.h} L ${
      el.w * 0.72
    } ${el.h * 0.65} L 0 ${el.h * 0.65} Z`;
    page.drawSvgPath(svgPath, {
      x: el.x,
      y: pdfY(el.y),
      color: hasFill ? parseHexRgb(el.fill) : undefined,
      borderColor: hasStroke ? parseHexRgb(el.stroke) : undefined,
      borderWidth: hasStroke ? el.strokeWidth : 0,
      opacity,
    });
    return;
  }

  page.drawRectangle({
    x: el.x,
    y: pdfY(el.y, el.h),
    width: el.w,
    height: el.h,
    color: hasFill ? parseHexRgb(el.fill) : undefined,
    borderColor: hasStroke ? parseHexRgb(el.stroke) : undefined,
    borderWidth: hasStroke ? el.strokeWidth : 0,
    opacity,
  });
}

function drawTableElement(
  page: PDFPage,
  el: TableElement,
  bundle: EmbeddedFontBundle
) {
  const cols = Math.max(1, el.headers.length);
  const totalRows = 1 + el.rows.length;
  const colW = el.w / cols;
  const rowH = Math.max(24, el.h / totalRows);
  const borderColor = parseHexRgb(el.borderColor);

  // Header row
  el.headers.forEach((hdr, cIdx) => {
    const cx = el.x + cIdx * colW;
    const cy = el.y;
    page.drawRectangle({
      x: cx,
      y: pdfY(cy, rowH),
      width: colW,
      height: rowH,
      color: parseHexRgb(el.headerBg),
      borderColor,
      borderWidth: 1,
    });
    const lines = wrapTextForPdf(hdr, bundle.sansBold, el.fontSize, colW - 14);
    const text = lines[0] ?? "";
    if (text) {
      page.drawText(text, {
        x: cx + 7,
        y: pdfY(cy + el.fontSize + 6),
        size: el.fontSize,
        font: bundle.sansBold,
        color: parseHexRgb(el.headerColor),
      });
    }
  });

  // Body rows
  el.rows.forEach((row, rIdx) => {
    const cy = el.y + (rIdx + 1) * rowH;
    const rowBg = rIdx % 2 === 0 ? el.cellBg : el.altRowBg;
    el.headers.forEach((_, cIdx) => {
      const cx = el.x + cIdx * colW;
      page.drawRectangle({
        x: cx,
        y: pdfY(cy, rowH),
        width: colW,
        height: rowH,
        color: parseHexRgb(rowBg),
        borderColor,
        borderWidth: 1,
      });
      const cellVal = row[cIdx] ?? "";
      const lines = wrapTextForPdf(
        cellVal,
        bundle.sansRegular,
        el.fontSize,
        colW - 14
      );
      lines.slice(0, 2).forEach((ln, li) => {
        if (!ln) return;
        page.drawText(ln, {
          x: cx + 7,
          y: pdfY(cy + el.fontSize + 5 + li * (el.fontSize * 1.25)),
          size: el.fontSize,
          font: bundle.sansRegular,
          color: parseHexRgb(el.textColor),
        });
      });
    });
  });
}

function drawChartElement(
  page: PDFPage,
  el: ChartElement,
  theme: PresentationTheme,
  bundle: EmbeddedFontBundle
) {
  const { palette } = theme;
  page.drawRectangle({
    x: el.x,
    y: pdfY(el.y, el.h),
    width: el.w,
    height: el.h,
    color: parseHexRgb(palette.surface),
    borderColor: parseHexRgb(palette.border),
    borderWidth: theme.geometry.borderWidth,
  });

  if (el.title) {
    const t = sanitizeForFont(el.title, bundle.sansBold);
    page.drawText(t, {
      x: el.x + 14,
      y: pdfY(el.y + 22),
      size: 13,
      font: bundle.sansBold,
      color: parseHexRgb(palette.ink),
    });
  }

  const labels = el.labels.length > 0 ? el.labels : ["Нет данных"];
  const series =
    el.series.length > 0
      ? el.series
      : [{ name: "Значение", values: [0], color: palette.accent }];

  const titleH = el.title ? 32 : 10;
  const legendH = el.showLegend ? 26 : 10;
  const padL = 44;
  const padR = 18;
  const padT = titleH + 10;
  const padB = legendH + 26;
  const plotW = Math.max(60, el.w - padL - padR);
  const plotH = Math.max(50, el.h - padT - padB);

  const isRadial = el.chartType === "pie" || el.chartType === "donut";

  if (isRadial) {
    const first = series[0];
    const values = labels.map((_, idx) => Math.max(0, first.values[idx] ?? 0));
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const cx = el.x + el.w * 0.36;
    const cyTop = el.y + padT + plotH / 2;
    const r = Math.max(32, Math.min(plotW * 0.32, plotH * 0.44));
    let angle = -Math.PI / 2;

    values.forEach((val, idx) => {
      const sliceAngle = (val / total) * Math.PI * 2;
      const start = angle;
      const end = angle + sliceAngle;
      angle = end;

      const x1 = cx + r * Math.cos(start);
      const y1 = cyTop + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cyTop + r * Math.sin(end);
      const largeArc = sliceAngle > Math.PI ? 1 : 0;
      const color = parseHexRgb(
        palette.chartColors[idx % palette.chartColors.length]
      );

      // SVG path uses relative/document origin at page bottom-left when drawn at (0, SLIDE_HEIGHT)
      const svgPath = `M ${cx} ${cyTop} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
      page.drawSvgPath(svgPath, {
        x: 0,
        y: SLIDE_HEIGHT,
        color,
        borderColor: parseHexRgb(palette.surface),
        borderWidth: 1.5,
      });

      const legX = cx + r + 24;
      const legY = el.y + padT + 14 + idx * 20;
      page.drawRectangle({
        x: legX,
        y: pdfY(legY, 9),
        width: 9,
        height: 9,
        color,
      });
      page.drawText(sanitizeForFont(`${labels[idx]}: ${val}`, bundle.sansRegular), {
        x: legX + 14,
        y: pdfY(legY + 8),
        size: 11,
        font: bundle.sansRegular,
        color: parseHexRgb(palette.ink),
      });
    });

    if (el.chartType === "donut") {
      page.drawCircle({
        x: cx,
        y: pdfY(cyTop),
        size: r * 0.52,
        color: parseHexRgb(palette.surface),
      });
    }
    return;
  }

  const allVals = series.flatMap((s) => s.values);
  const maxVal = Math.ceil(Math.max(1, ...allVals) * 1.15);

  // Gridlines & Y ticks
  for (let t = 0; t <= 4; t++) {
    const ratio = t / 4;
    const yScreen = el.y + padT + plotH - ratio * plotH;
    page.drawLine({
      start: { x: el.x + padL, y: pdfY(yScreen) },
      end: { x: el.x + padL + plotW, y: pdfY(yScreen) },
      thickness: t === 0 ? 1 : 0.6,
      color: parseHexRgb(palette.border),
      opacity: t === 0 ? 0.9 : 0.55,
    });
    const tickTxt = String(Math.round(ratio * maxVal));
    const tw = bundle.sansRegular.widthOfTextAtSize(tickTxt, 9);
    page.drawText(tickTxt, {
      x: el.x + padL - 6 - tw,
      y: pdfY(yScreen + 3),
      size: 9,
      font: bundle.sansRegular,
      color: parseHexRgb(palette.inkMuted),
    });
  }

  const catW = plotW / Math.max(1, labels.length);
  labels.forEach((lbl, idx) => {
    const safeLbl = sanitizeForFont(
      lbl.length > 12 ? `${lbl.slice(0, 11)}…` : lbl,
      bundle.sansRegular
    );
    const lw = bundle.sansRegular.widthOfTextAtSize(safeLbl, 10);
    const cx = el.x + padL + idx * catW + catW / 2;
    page.drawText(safeLbl, {
      x: cx - lw / 2,
      y: pdfY(el.y + padT + plotH + 15),
      size: 10,
      font: bundle.sansRegular,
      color: parseHexRgb(palette.inkMuted),
    });
  });

  if (el.chartType === "bar") {
    labels.forEach((_, catIdx) => {
      const groupW = Math.min(catW * 0.7, series.length * 34);
      const barW = Math.max(
        8,
        (groupW - (series.length - 1) * 4) / Math.max(1, series.length)
      );
      const left = el.x + padL + catIdx * catW + (catW - groupW) / 2;

      series.forEach((s, sIdx) => {
        const val = s.values[catIdx] ?? 0;
        const barH = Math.max(2, (val / maxVal) * plotH);
        const bx = left + sIdx * (barW + 4);
        const by = el.y + padT + plotH - barH;
        const col = parseHexRgb(
          s.color || palette.chartColors[sIdx % palette.chartColors.length]
        );
        page.drawRectangle({
          x: bx,
          y: pdfY(by, barH),
          width: barW,
          height: barH,
          color: col,
        });
        if (el.showValues) {
          const vt = String(val);
          const vw = bundle.sansBold.widthOfTextAtSize(vt, 9);
          page.drawText(vt, {
            x: bx + barW / 2 - vw / 2,
            y: pdfY(by - 4),
            size: 9,
            font: bundle.sansBold,
            color: parseHexRgb(palette.ink),
          });
        }
      });
    });
  } else {
    series.forEach((s, sIdx) => {
      const col = parseHexRgb(
        s.color || palette.chartColors[sIdx % palette.chartColors.length]
      );
      const pts = labels.map((_, catIdx) => {
        const val = s.values[catIdx] ?? 0;
        const px = el.x + padL + catIdx * catW + catW / 2;
        const py = el.y + padT + plotH - (val / maxVal) * plotH;
        return { px, py, val };
      });
      for (let i = 0; i < pts.length - 1; i++) {
        page.drawLine({
          start: { x: pts[i].px, y: pdfY(pts[i].py) },
          end: { x: pts[i + 1].px, y: pdfY(pts[i + 1].py) },
          thickness: 2.2,
          color: col,
        });
      }
      pts.forEach((p) => {
        page.drawCircle({
          x: p.px,
          y: pdfY(p.py),
          size: 3.5,
          color: col,
        });
        if (el.showValues) {
          const vt = String(p.val);
          const vw = bundle.sansBold.widthOfTextAtSize(vt, 9);
          page.drawText(vt, {
            x: p.px - vw / 2,
            y: pdfY(p.py - 8),
            size: 9,
            font: bundle.sansBold,
            color: parseHexRgb(palette.ink),
          });
        }
      });
    });
  }

  if (el.showLegend) {
    series.forEach((s, idx) => {
      const lx = el.x + padL + idx * 110;
      const ly = el.y + el.h - 18;
      const col = parseHexRgb(
        s.color || palette.chartColors[idx % palette.chartColors.length]
      );
      page.drawRectangle({
        x: lx,
        y: pdfY(ly, 8),
        width: 8,
        height: 8,
        color: col,
      });
      page.drawText(sanitizeForFont(s.name, bundle.sansRegular), {
        x: lx + 12,
        y: pdfY(ly + 8),
        size: 10,
        font: bundle.sansRegular,
        color: parseHexRgb(palette.inkMuted),
      });
    });
  }
}

function drawDiagramElement(
  page: PDFPage,
  el: DiagramElement,
  theme: PresentationTheme,
  bundle: EmbeddedFontBundle
) {
  const { palette } = theme;
  page.drawRectangle({
    x: el.x,
    y: pdfY(el.y, el.h),
    width: el.w,
    height: el.h,
    color: parseHexRgb(palette.surface),
    borderColor: parseHexRgb(palette.border),
    borderWidth: theme.geometry.borderWidth,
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
    const nx = startX + idx * (nw + gap);
    posMap.set(n.id, { x: nx, y: nodeY, w: nw, h: nh });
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
    const x1 = from.x + from.w;
    const y1 = from.y + from.h / 2;
    const x2 = to.x;
    const y2 = to.y + to.h / 2;
    page.drawLine({
      start: { x: x1, y: pdfY(y1) },
      end: { x: x2, y: pdfY(y2) },
      thickness: 1.6,
      color: parseHexRgb(palette.inkMuted),
    });
  });

  nodes.forEach((n, idx) => {
    const box = posMap.get(n.id)!;
    const col = parseHexRgb(
      n.color || palette.chartColors[idx % palette.chartColors.length]
    );
    page.drawRectangle({
      x: box.x,
      y: pdfY(box.y, box.h),
      width: box.w,
      height: box.h,
      color: parseHexRgb(palette.bg),
      borderColor: col,
      borderWidth: 2,
    });
    page.drawRectangle({
      x: box.x,
      y: pdfY(box.y, 5),
      width: box.w,
      height: 5,
      color: col,
    });

    const lbl = sanitizeForFont(n.label, bundle.sansBold);
    const lw = bundle.sansBold.widthOfTextAtSize(lbl, 12);
    page.drawText(lbl, {
      x: box.x + Math.max(6, (box.w - lw) / 2),
      y: pdfY(box.y + box.h * 0.48),
      size: 12,
      font: bundle.sansBold,
      color: parseHexRgb(palette.ink),
    });

    if (n.sublabel) {
      const sub = sanitizeForFont(n.sublabel, bundle.sansRegular);
      const sw = bundle.sansRegular.widthOfTextAtSize(sub, 10);
      page.drawText(sub, {
        x: box.x + Math.max(6, (box.w - sw) / 2),
        y: pdfY(box.y + box.h * 0.74),
        size: 10,
        font: bundle.sansRegular,
        color: parseHexRgb(palette.inkMuted),
      });
    }
  });
}

async function drawImageElement(
  pdfDoc: PDFDocument,
  page: PDFPage,
  el: ImageElement,
  theme: PresentationTheme,
  bundle: EmbeddedFontBundle
) {
  try {
    const match = el.src.match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
    if (match) {
      const ext = match[1].toLowerCase();
      const bytes = Buffer.from(match[2], "base64");
      const embedded =
        ext === "png"
          ? await pdfDoc.embedPng(bytes)
          : await pdfDoc.embedJpg(bytes);
      page.drawImage(embedded, {
        x: el.x,
        y: pdfY(el.y, el.h),
        width: el.w,
        height: el.h,
      });
      return;
    }
  } catch {
    // Fallback cleanly to vector frame below
  }

  page.drawRectangle({
    x: el.x,
    y: pdfY(el.y, el.h),
    width: el.w,
    height: el.h,
    color: parseHexRgb(theme.palette.surfaceAlt),
    borderColor: parseHexRgb(theme.palette.border),
    borderWidth: 1,
  });
  const label = sanitizeForFont(el.alt || "Изображение", bundle.sansRegular);
  page.drawText(label, {
    x: el.x + 16,
    y: pdfY(el.y + el.h / 2),
    size: 12,
    font: bundle.sansRegular,
    color: parseHexRgb(theme.palette.inkMuted),
  });
}

export async function exportDeckToPdf(
  deck: Deck,
  theme: PresentationTheme
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(deck.title || "Презентация Кадр");
  pdfDoc.setCreator("Кадр — AI-студия презентаций");

  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const [sansRegBytes, sansBoldBytes, serifRegBytes, serifBoldBytes, monoBytes] =
    await Promise.all([
      fs.readFile(path.join(fontsDir, "PTSans-Regular.ttf")),
      fs.readFile(path.join(fontsDir, "PTSans-Bold.ttf")),
      fs.readFile(path.join(fontsDir, "PTSerif-Regular.ttf")),
      fs.readFile(path.join(fontsDir, "PTSerif-Bold.ttf")),
      fs.readFile(path.join(fontsDir, "PTMono-Regular.ttf")),
    ]);

  const bundle: EmbeddedFontBundle = {
    sansRegular: await pdfDoc.embedFont(sansRegBytes),
    sansBold: await pdfDoc.embedFont(sansBoldBytes),
    serifRegular: await pdfDoc.embedFont(serifRegBytes),
    serifBold: await pdfDoc.embedFont(serifBoldBytes),
    monoRegular: await pdfDoc.embedFont(monoBytes),
  };

  for (let i = 0; i < deck.slides.length; i++) {
    const slide = deck.slides[i];
    const page = pdfDoc.addPage([SLIDE_WIDTH, SLIDE_HEIGHT]);
    drawBackdropAndMotif(page, slide, theme, i, deck.slides.length, bundle);

    for (const el of slide.elements) {
      switch (el.type) {
        case "shape":
          drawShapeElement(page, el);
          break;
        case "text":
          drawTextElement(page, el, theme, bundle);
          break;
        case "table":
          drawTableElement(page, el, bundle);
          break;
        case "chart":
          drawChartElement(page, el, theme, bundle);
          break;
        case "diagram":
          drawDiagramElement(page, el, theme, bundle);
          break;
        case "image":
          await drawImageElement(pdfDoc, page, el, theme, bundle);
          break;
      }
    }
  }

  return pdfDoc.save();
}
