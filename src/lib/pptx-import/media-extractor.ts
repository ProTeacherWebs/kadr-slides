import JSZip from "jszip";
import { asArray, parseXml, XmlNode } from "./xml-helpers";

function mimeFromExtension(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return "image/png";
}

function normalizeZipTarget(baseDir: string, target: string): string {
  if (target.startsWith("/")) return target.slice(1);
  const parts = [...baseDir.split("/").filter(Boolean), ...target.split("/")];
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === "." || !part) continue;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  }
  return resolved.join("/");
}

export async function extractSlideMedia(
  zip: JSZip,
  slideZipPath: string
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const lastSlash = slideZipPath.lastIndexOf("/");
  const dir = lastSlash >= 0 ? slideZipPath.slice(0, lastSlash) : "";
  const fileName = lastSlash >= 0 ? slideZipPath.slice(lastSlash + 1) : slideZipPath;
  const relsPath = dir ? `${dir}/_rels/${fileName}.rels` : `_rels/${fileName}.rels`;

  const relsFile = zip.file(relsPath);
  if (!relsFile) return map;

  const relsXml = await relsFile.async("string");
  const parsed = parseXml(relsXml);
  const relsRoot = parsed["Relationships"] as XmlNode | undefined;
  const relationships = asArray(relsRoot?.["Relationship"] as XmlNode | XmlNode[]);

  for (const rel of relationships) {
    const id = rel["@_Id"] as string | undefined;
    const target = rel["@_Target"] as string | undefined;
    const type = (rel["@_Type"] as string | undefined) ?? "";
    if (!id || !target || !type.includes("/image")) continue;

    const zipTarget = normalizeZipTarget(dir, target);
    const mediaFile = zip.file(zipTarget);
    if (!mediaFile) continue;

    const base64 = await mediaFile.async("base64");
    const mime = mimeFromExtension(zipTarget);
    map.set(id, `data:${mime};base64,${base64}`);
  }

  return map;
}
