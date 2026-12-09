import {
  ImageElement,
  PresentationTheme,
  ShapeElement,
  ShapeType,
  SlideElement,
  TableElement,
  TextElement,
} from "@/types/presentation";
import { createId } from "@/lib/utils";
import { PptxDimensions, ThemeColorMap } from "./types";
import {
  asArray,
  extractTextFromNode,
  parseXfrm,
  resolveColor,
  XmlNode,
} from "./xml-helpers";

function mapPresetShape(prst?: string): ShapeType {
  if (!prst) return "rect";
  if (prst === "roundRect" || prst === "snip1Rect") return "roundRect";
  if (prst === "ellipse" || prst === "oval") return "ellipse";
  if (prst === "rightArrow" || prst === "arrow") return "arrow";
  if (prst === "line" || prst === "straightConnector1") return "line";
  return "rect";
}

function parseParagraphs(
  txBody: XmlNode,
  colorMap: ThemeColorMap,
  theme: PresentationTheme
): {
  text: string;
  fontSize: number;
  fontWeight: 400 | 500 | 600 | 700 | 800;
  italic: boolean;
  underline: boolean;
  color: string;
  align: "left" | "center" | "right";
  bullets: boolean;
} {
  const paragraphs = asArray(txBody["a:p"] as XmlNode | XmlNode[]);
  const lines: string[] = [];
  let fontSize = 18;
  let isBold = false;
  let isItalic = false;
  let isUnderline = false;
  let color = theme.palette.ink;
  let align: "left" | "center" | "right" = "left";
  let bullets = false;
  let foundStyle = false;

  for (const p of paragraphs) {
    const pPr = p["a:pPr"] as XmlNode | undefined;
    if (pPr) {
      const algn = pPr["@_algn"] as string | undefined;
      if (algn === "ctr") align = "center";
      else if (algn === "r") align = "right";
      if (pPr["a:buChar"] || pPr["a:buAutoNum"]) {
        bullets = true;
      }
    }

    const runs = asArray(p["a:r"] as XmlNode | XmlNode[]);
    let lineText = "";
    for (const r of runs) {
      const rPr = r["a:rPr"] as XmlNode | undefined;
      if (rPr && !foundStyle) {
        const sz = Number(rPr["@_sz"]);
        if (Number.isFinite(sz) && sz > 0) {
          // OOXML sz is hundredths of pt; 1 pt ~ 1.33 px at 960x540 (10x5.625 in)
          fontSize = Math.max(10, Math.min(84, Math.round((sz / 100) * 1.33)));
        }
        if (rPr["@_b"] === "1" || rPr["@_b"] === "true") isBold = true;
        if (rPr["@_i"] === "1" || rPr["@_i"] === "true") isItalic = true;
        if (rPr["@_u"] && rPr["@_u"] !== "none") isUnderline = true;

        const solidFill = rPr["a:solidFill"];
        const resolved = resolveColor(solidFill, colorMap);
        if (resolved) color = resolved;
        foundStyle = true;
      }
      lineText += extractTextFromNode(r["a:t"]);
    }

    if (!runs.length && p["a:fld"]) {
      lineText += extractTextFromNode(p["a:fld"]);
    }
    if (lineText.trim()) {
      lines.push(lineText.trim());
    }
  }

  return {
    text: lines.join("\n"),
    fontSize,
    fontWeight: isBold ? 700 : 400,
    italic: isItalic,
    underline: isUnderline,
    color,
    align,
    bullets: bullets && lines.length > 1,
  };
}

function parseTableGraphic(
  graphicFrame: XmlNode,
  dims: PptxDimensions,
  colorMap: ThemeColorMap,
  theme: PresentationTheme
): TableElement | null {
  const xfrm = parseXfrm(graphicFrame["p:xfrm"], dims);
  if (!xfrm) return null;

  const graphic = graphicFrame["a:graphic"] as XmlNode | undefined;
  const graphicData = graphic?.["a:graphicData"] as XmlNode | undefined;
  const tbl = graphicData?.["a:tbl"] as XmlNode | undefined;
  if (!tbl) return null;

  const trs = asArray(tbl["a:tr"] as XmlNode | XmlNode[]);
  if (trs.length === 0) return null;

  const parsedRows: string[][] = [];
  let headerBg = theme.palette.accent;

  trs.forEach((tr, rIdx) => {
    const tcs = asArray(tr["a:tc"] as XmlNode | XmlNode[]);
    const rowCells: string[] = [];
    tcs.forEach((tc, cIdx) => {
      if (rIdx === 0 && cIdx === 0) {
        const tcPr = tc["a:tcPr"] as XmlNode | undefined;
        const fill = resolveColor(tcPr?.["a:solidFill"], colorMap);
        if (fill) headerBg = fill;
      }
      const txBody = tc["a:txBody"] as XmlNode | undefined;
      if (txBody) {
        const ps = asArray(txBody["a:p"] as XmlNode | XmlNode[]);
        const cellText = ps
          .map((p) =>
            asArray(p["a:r"] as XmlNode | XmlNode[])
              .map((r) => extractTextFromNode(r["a:t"]))
              .join("")
          )
          .join(" ")
          .trim();
        rowCells.push(cellText);
      } else {
        rowCells.push("");
      }
    });
    if (rowCells.length > 0) {
      parsedRows.push(rowCells);
    }
  });

  if (parsedRows.length === 0) return null;
  const headers = parsedRows[0];
  const rows = parsedRows.slice(1);

  return {
    id: createId("el"),
    type: "table",
    x: xfrm.x,
    y: xfrm.y,
    w: xfrm.w,
    h: xfrm.h,
    headers,
    rows: rows.length > 0 ? rows : [headers.map(() => "")],
    headerBg,
    headerColor: "#FFFFFF",
    cellBg: theme.palette.surface,
    altRowBg: theme.palette.surfaceAlt,
    textColor: theme.palette.ink,
    borderColor: theme.palette.border,
    fontSize: 13,
  };
}

export function mapShapeTree(
  spTree: XmlNode | undefined,
  dims: PptxDimensions,
  colorMap: ThemeColorMap,
  mediaMap: Map<string, string>,
  theme: PresentationTheme,
  offset = { x: 0, y: 0 }
): { elements: SlideElement[]; texts: string[] } {
  const elements: SlideElement[] = [];
  const texts: string[] = [];
  if (!spTree) return { elements, texts };

  // 1. Shapes & TextBoxes (p:sp)
  for (const sp of asArray(spTree["p:sp"] as XmlNode | XmlNode[])) {
    const spPr = sp["p:spPr"] as XmlNode | undefined;
    const xfrm = parseXfrm(spPr?.["a:xfrm"], dims);
    if (!xfrm) continue;

    const fillColor = resolveColor(spPr?.["a:solidFill"], colorMap);
    const ln = spPr?.["a:ln"] as XmlNode | undefined;
    const strokeColor = resolveColor(ln?.["a:solidFill"], colorMap);
    const prstGeom = spPr?.["a:prstGeom"] as XmlNode | undefined;
    const shapeType = mapPresetShape(prstGeom?.["@_prst"] as string | undefined);

    const txBody = sp["p:txBody"] as XmlNode | undefined;
    const parsedText = txBody ? parseParagraphs(txBody, colorMap, theme) : null;

    if (parsedText && parsedText.text.trim()) {
      texts.push(parsedText.text.trim());
      const el: TextElement = {
        id: createId("el"),
        type: "text",
        role: parsedText.fontSize >= 26 ? "heading" : "body",
        x: xfrm.x + offset.x,
        y: xfrm.y + offset.y,
        w: xfrm.w,
        h: xfrm.h,
        text: parsedText.text,
        fontFamily:
          parsedText.fontSize >= 26
            ? theme.typography.headingFont
            : theme.typography.bodyFont,
        fontSize: parsedText.fontSize,
        fontWeight: parsedText.fontWeight,
        italic: parsedText.italic,
        underline: parsedText.underline,
        color: parsedText.color,
        align: parsedText.align,
        lineHeight: 1.3,
        bullets: parsedText.bullets,
        backgroundColor: fillColor,
        borderColor: strokeColor,
        borderRadius: shapeType === "roundRect" ? 8 : 0,
        padding: 8,
      };
      elements.push(el);
    } else if (fillColor || strokeColor) {
      const shapeEl: ShapeElement = {
        id: createId("el"),
        type: "shape",
        shapeType,
        x: xfrm.x + offset.x,
        y: xfrm.y + offset.y,
        w: xfrm.w,
        h: xfrm.h,
        fill: fillColor ?? "transparent",
        stroke: strokeColor ?? "transparent",
        strokeWidth: strokeColor ? 1.5 : 0,
        borderRadius: shapeType === "roundRect" ? 8 : 0,
      };
      elements.push(shapeEl);
    }
  }

  // 2. Pictures (p:pic)
  for (const pic of asArray(spTree["p:pic"] as XmlNode | XmlNode[])) {
    const spPr = pic["p:spPr"] as XmlNode | undefined;
    const xfrm = parseXfrm(spPr?.["a:xfrm"], dims);
    const blipFill = pic["p:blipFill"] as XmlNode | undefined;
    const blip = blipFill?.["a:blip"] as XmlNode | undefined;
    const embedId = blip?.["@_r:embed"] as string | undefined;
    if (!xfrm || !embedId) continue;

    const src = mediaMap.get(embedId);
    if (!src) continue;

    const nvPicPr = pic["p:nvPicPr"] as XmlNode | undefined;
    const cNvPr = nvPicPr?.["p:cNvPr"] as XmlNode | undefined;
    const alt = (cNvPr?.["@_descr"] as string | undefined) || "Изображение PPTX";

    const imgEl: ImageElement = {
      id: createId("el"),
      type: "image",
      x: xfrm.x + offset.x,
      y: xfrm.y + offset.y,
      w: xfrm.w,
      h: xfrm.h,
      src,
      alt,
      fit: "contain",
      borderRadius: 0,
    };
    elements.push(imgEl);
  }

  // 3. Connectors / Lines (p:cxnSp)
  for (const cxn of asArray(spTree["p:cxnSp"] as XmlNode | XmlNode[])) {
    const spPr = cxn["p:spPr"] as XmlNode | undefined;
    const xfrm = parseXfrm(spPr?.["a:xfrm"], dims);
    if (!xfrm) continue;
    const ln = spPr?.["a:ln"] as XmlNode | undefined;
    const strokeColor =
      resolveColor(ln?.["a:solidFill"], colorMap) ?? theme.palette.border;
    elements.push({
      id: createId("el"),
      type: "shape",
      shapeType: "line",
      x: xfrm.x + offset.x,
      y: xfrm.y + offset.y,
      w: xfrm.w,
      h: Math.max(2, xfrm.h),
      fill: strokeColor,
      stroke: strokeColor,
      strokeWidth: 2,
    });
  }

  // 4. Tables inside graphicFrame (p:graphicFrame)
  for (const gf of asArray(spTree["p:graphicFrame"] as XmlNode | XmlNode[])) {
    const tableEl = parseTableGraphic(gf, dims, colorMap, theme);
    if (tableEl) {
      tableEl.x += offset.x;
      tableEl.y += offset.y;
      elements.push(tableEl);
      texts.push(
        [tableEl.headers.join(" | "), ...tableEl.rows.map((r) => r.join(" | "))].join(
          "\n"
        )
      );
    }
  }

  // 5. Grouped shapes (p:grpSp)
  for (const grp of asArray(spTree["p:grpSp"] as XmlNode | XmlNode[])) {
    const nested = mapShapeTree(grp, dims, colorMap, mediaMap, theme, offset);
    elements.push(...nested.elements);
    texts.push(...nested.texts);
  }

  return { elements, texts };
}
