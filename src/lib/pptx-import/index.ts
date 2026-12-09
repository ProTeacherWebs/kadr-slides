import JSZip from "jszip";
import { MAX_SLIDES, Slide } from "@/types/presentation";
import { PptxDimensions, PptxImportResult } from "./types";
import { asArray, parseXml, resolveColor, XmlNode } from "./xml-helpers";
import { parsePptxTheme } from "./theme-parser";
import { extractSlideMedia } from "./media-extractor";
import { parseSlideXml } from "./slide-parser";

function normalizeZipPath(base: string, target: string): string {
  const cleanTarget = target.replace(/^\/+/, "");
  if (cleanTarget.startsWith("ppt/")) return cleanTarget;
  return `${base}/${cleanTarget}`.replace(/\/+/g, "/");
}

export async function importPptxBuffer(
  buffer: Buffer | Uint8Array,
  fileName: string
): Promise<PptxImportResult> {
  const zip = await JSZip.loadAsync(buffer);
  const warnings: string[] = [];

  const { theme, colorMap } = await parsePptxTheme(zip, fileName);

  // Read presentation.xml for dimensions and slide order
  let dims: PptxDimensions = { cx: 9144000, cy: 5143500 }; // standard 16:9 EMU
  let slideZipPaths: string[] = [];

  const presFile = zip.file("ppt/presentation.xml");
  const presRelsFile = zip.file("ppt/_rels/presentation.xml.rels");

  if (presFile) {
    const presParsed = parseXml(await presFile.async("string"));
    const presentation = presParsed["p:presentation"] as XmlNode | undefined;
    const sldSz = presentation?.["p:sldSz"] as XmlNode | undefined;
    if (sldSz) {
      const cx = Number(sldSz["@_cx"]);
      const cy = Number(sldSz["@_cy"]);
      if (Number.isFinite(cx) && cx > 0 && Number.isFinite(cy) && cy > 0) {
        dims = { cx, cy };
      }
    }

    if (presRelsFile) {
      const relsParsed = parseXml(await presRelsFile.async("string"));
      const relsRoot = relsParsed["Relationships"] as XmlNode | undefined;
      const relMap = new Map<string, string>();
      for (const rel of asArray(relsRoot?.["Relationship"] as XmlNode | XmlNode[])) {
        const id = rel["@_Id"] as string | undefined;
        const target = rel["@_Target"] as string | undefined;
        if (id && target) {
          relMap.set(id, normalizeZipPath("ppt", target));
        }
      }

      const sldIdLst = presentation?.["p:sldIdLst"] as XmlNode | undefined;
      const sldIds = asArray(sldIdLst?.["p:sldId"] as XmlNode | XmlNode[]);
      for (const item of sldIds) {
        const rId = item["@_r:id"] as string | undefined;
        if (rId && relMap.has(rId)) {
          slideZipPaths.push(relMap.get(rId)!);
        }
      }
    }
  }

  // Fallback slide discovery if presentation.xml rels were absent
  if (slideZipPaths.length === 0) {
    slideZipPaths = Object.keys(zip.files)
      .filter((p) => /^ppt\/slides\/slide\d+\.xml$/i.test(p))
      .sort((a, b) => {
        const na = Number(a.match(/(\d+)/)?.[1] ?? 0);
        const nb = Number(b.match(/(\d+)/)?.[1] ?? 0);
        return na - nb;
      });
  }

  if (slideZipPaths.length > MAX_SLIDES) {
    warnings.push(
      `Файл содержит ${slideZipPaths.length} слайдов. Импортированы первые ${MAX_SLIDES}.`
    );
    slideZipPaths = slideZipPaths.slice(0, MAX_SLIDES);
  }

  // Optional master background
  let masterBgColor: string | undefined;
  const masterFile = zip.file("ppt/slideMasters/slideMaster1.xml");
  if (masterFile) {
    const masterParsed = parseXml(await masterFile.async("string"));
    const sldMaster = masterParsed["p:sldMaster"] as XmlNode | undefined;
    const cSld = sldMaster?.["p:cSld"] as XmlNode | undefined;
    const bgPr = (cSld?.["p:bg"] as XmlNode | undefined)?.["p:bgPr"] as
      | XmlNode
      | undefined;
    masterBgColor = resolveColor(bgPr?.["a:solidFill"], colorMap);
  }

  const slides: Slide[] = [];
  const plainTexts: string[] = [];

  for (let i = 0; i < slideZipPaths.length; i++) {
    const path = slideZipPaths[i];
    const slideFile = zip.file(path);
    if (!slideFile) continue;

    const xml = await slideFile.async("string");
    const mediaMap = await extractSlideMedia(zip, path);
    const parsed = parseSlideXml({
      slideXml: xml,
      slideIndex: i,
      dims,
      colorMap,
      mediaMap,
      theme,
      masterBgColor,
    });
    slides.push(parsed.slide);
    if (parsed.plainText.trim()) {
      plainTexts.push(`Слайд ${i + 1}: ${parsed.plainText.trim()}`);
    }
  }

  if (slides.length === 0) {
    throw new Error("В PPTX-файле не найдено ни одного слайда.");
  }

  const baseTitle = fileName.replace(/\.pptx$/i, "").trim() || "Импорт PPTX";

  return {
    title: slides[0]?.title || baseTitle,
    slides,
    extractedTheme: theme,
    plainText: plainTexts.join("\n\n"),
    warnings,
  };
}
