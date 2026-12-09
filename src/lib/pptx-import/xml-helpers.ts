import { XMLParser } from "fast-xml-parser";
import { SLIDE_HEIGHT, SLIDE_WIDTH } from "@/types/presentation";
import { PptxDimensions, ThemeColorMap } from "./types";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseTagValue: false,
  trimValues: false,
});

export type XmlNode = Record<string, unknown>;

export function parseXml(xml: string): XmlNode {
  return (xmlParser.parse(xml) as XmlNode) ?? {};
}

export function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

export function emuToSlideX(emu: number | string | undefined, dims: PptxDimensions): number {
  const num = Number(emu ?? 0);
  if (!Number.isFinite(num) || dims.cx <= 0) return 0;
  return Math.round((num / dims.cx) * SLIDE_WIDTH);
}

export function emuToSlideY(emu: number | string | undefined, dims: PptxDimensions): number {
  const num = Number(emu ?? 0);
  if (!Number.isFinite(num) || dims.cy <= 0) return 0;
  return Math.round((num / dims.cy) * SLIDE_HEIGHT);
}

export function parseXfrm(
  xfrmNode: unknown,
  dims: PptxDimensions
): { x: number; y: number; w: number; h: number } | null {
  if (!xfrmNode || typeof xfrmNode !== "object") return null;
  const node = xfrmNode as XmlNode;
  const off = node["a:off"] as XmlNode | undefined;
  const ext = node["a:ext"] as XmlNode | undefined;
  if (!off || !ext) return null;

  return {
    x: emuToSlideX(off["@_x"] as string | undefined, dims),
    y: emuToSlideY(off["@_y"] as string | undefined, dims),
    w: Math.max(12, emuToSlideX(ext["@_cx"] as string | undefined, dims)),
    h: Math.max(8, emuToSlideY(ext["@_cy"] as string | undefined, dims)),
  };
}

function adjustHexColor(
  hex: string,
  lumMod?: number,
  lumOff?: number,
  tint?: number,
  shade?: number
): string {
  const clean = hex.replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return hex;
  let r = parseInt(clean.slice(0, 2), 16);
  let g = parseInt(clean.slice(2, 4), 16);
  let b = parseInt(clean.slice(4, 6), 16);

  if (lumMod !== undefined) {
    const f = lumMod / 100000;
    r = Math.round(r * f);
    g = Math.round(g * f);
    b = Math.round(b * f);
  }
  if (lumOff !== undefined) {
    const o = (lumOff / 100000) * 255;
    r = Math.round(r + o);
    g = Math.round(g + o);
    b = Math.round(b + o);
  }
  if (tint !== undefined) {
    const t = tint / 100000;
    r = Math.round(r + (255 - r) * (1 - t));
    g = Math.round(g + (255 - g) * (1 - t));
    b = Math.round(b + (255 - b) * (1 - t));
  }
  if (shade !== undefined) {
    const s = shade / 100000;
    r = Math.round(r * s);
    g = Math.round(g * s);
    b = Math.round(b * s);
  }

  const clampByte = (n: number) =>
    Math.min(255, Math.max(0, n)).toString(16).padStart(2, "0").toUpperCase();
  return `#${clampByte(r)}${clampByte(g)}${clampByte(b)}`;
}

export function resolveColor(
  colorContainer: unknown,
  colorMap: ThemeColorMap
): string | undefined {
  if (!colorContainer || typeof colorContainer !== "object") return undefined;
  const c = colorContainer as XmlNode;

  const srgb = c["a:srgbClr"] as XmlNode | undefined;
  if (srgb && typeof srgb["@_val"] === "string") {
    const base = `#${srgb["@_val"]}`;
    const lumMod = Number((srgb["a:lumMod"] as XmlNode | undefined)?.["@_val"]);
    const lumOff = Number((srgb["a:lumOff"] as XmlNode | undefined)?.["@_val"]);
    const tint = Number((srgb["a:tint"] as XmlNode | undefined)?.["@_val"]);
    const shade = Number((srgb["a:shade"] as XmlNode | undefined)?.["@_val"]);
    return adjustHexColor(
      base,
      Number.isFinite(lumMod) ? lumMod : undefined,
      Number.isFinite(lumOff) ? lumOff : undefined,
      Number.isFinite(tint) ? tint : undefined,
      Number.isFinite(shade) ? shade : undefined
    );
  }

  const sys = c["a:sysClr"] as XmlNode | undefined;
  if (sys && typeof sys["@_lastClr"] === "string") {
    return `#${sys["@_lastClr"]}`;
  }

  const scheme = c["a:schemeClr"] as XmlNode | undefined;
  if (scheme && typeof scheme["@_val"] === "string") {
    const key = scheme["@_val"];
    const base = colorMap[key] ?? "#16181A";
    const lumMod = Number((scheme["a:lumMod"] as XmlNode | undefined)?.["@_val"]);
    const lumOff = Number((scheme["a:lumOff"] as XmlNode | undefined)?.["@_val"]);
    const tint = Number((scheme["a:tint"] as XmlNode | undefined)?.["@_val"]);
    const shade = Number((scheme["a:shade"] as XmlNode | undefined)?.["@_val"]);
    return adjustHexColor(
      base,
      Number.isFinite(lumMod) ? lumMod : undefined,
      Number.isFinite(lumOff) ? lumOff : undefined,
      Number.isFinite(tint) ? tint : undefined,
      Number.isFinite(shade) ? shade : undefined
    );
  }

  return undefined;
}

export function extractTextFromNode(node: unknown): string {
  if (node === null || node === undefined) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join("");
  }
  if (typeof node === "object") {
    const rec = node as XmlNode;
    if ("#text" in rec && rec["#text"] !== undefined) {
      return String(rec["#text"]);
    }
    return Object.entries(rec)
      .filter(([k]) => !k.startsWith("@_"))
      .map(([, v]) => extractTextFromNode(v))
      .join("");
  }
  return "";
}
