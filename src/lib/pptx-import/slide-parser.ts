import { PresentationTheme, Slide } from "@/types/presentation";
import { createId } from "@/lib/utils";
import { PptxDimensions, ThemeColorMap } from "./types";
import { mapShapeTree } from "./shape-mapper";
import { parseXml, resolveColor, XmlNode } from "./xml-helpers";

function parseBackground(
  cSld: XmlNode | undefined,
  colorMap: ThemeColorMap,
  mediaMap: Map<string, string>,
  fallbackBg?: string
): { color?: string; imageDataUrl?: string } | undefined {
  const bg = cSld?.["p:bg"] as XmlNode | undefined;
  const bgPr = bg?.["p:bgPr"] as XmlNode | undefined;

  if (bgPr) {
    const solid = resolveColor(bgPr["a:solidFill"], colorMap);
    if (solid) return { color: solid };

    const gradFill = bgPr["a:gradFill"] as XmlNode | undefined;
    const gsLst = gradFill?.["a:gsLst"] as XmlNode | undefined;
    const firstGs = Array.isArray(gsLst?.["a:gs"])
      ? (gsLst?.["a:gs"] as XmlNode[])[0]
      : (gsLst?.["a:gs"] as XmlNode | undefined);
    const gradColor = resolveColor(firstGs, colorMap);
    if (gradColor) return { color: gradColor };

    const blipFill = bgPr["a:blipFill"] as XmlNode | undefined;
    const blip = blipFill?.["a:blip"] as XmlNode | undefined;
    const embedId = blip?.["@_r:embed"] as string | undefined;
    if (embedId && mediaMap.has(embedId)) {
      return { imageDataUrl: mediaMap.get(embedId) };
    }
  }

  const bgRef = bg?.["p:bgRef"] as XmlNode | undefined;
  if (bgRef) {
    const refColor = resolveColor(bgRef, colorMap);
    if (refColor) return { color: refColor };
  }

  return fallbackBg ? { color: fallbackBg } : undefined;
}

export function parseSlideXml(opts: {
  slideXml: string;
  slideIndex: number;
  dims: PptxDimensions;
  colorMap: ThemeColorMap;
  mediaMap: Map<string, string>;
  theme: PresentationTheme;
  masterBgColor?: string;
}): { slide: Slide; plainText: string } {
  const parsed = parseXml(opts.slideXml);
  const sld = parsed["p:sld"] as XmlNode | undefined;
  const cSld = sld?.["p:cSld"] as XmlNode | undefined;
  const spTree = cSld?.["p:spTree"] as XmlNode | undefined;

  const background = parseBackground(
    cSld,
    opts.colorMap,
    opts.mediaMap,
    opts.masterBgColor
  );

  const { elements, texts } = mapShapeTree(
    spTree,
    opts.dims,
    opts.colorMap,
    opts.mediaMap,
    opts.theme
  );

  const firstLine = texts[0]?.split(/\r?\n/)[0]?.trim();
  const title = firstLine
    ? firstLine.slice(0, 64)
    : `Слайд ${opts.slideIndex + 1}`;

  const slide: Slide = {
    id: createId("slide"),
    layout: "freeform",
    title,
    background,
    elements,
  };

  return {
    slide,
    plainText: texts.join("\n"),
  };
}
