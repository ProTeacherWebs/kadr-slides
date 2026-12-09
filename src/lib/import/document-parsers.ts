import mammoth from "mammoth";
import { extractText } from "unpdf";

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function parseDocxBuffer(buffer: Buffer): Promise<{
  plainText: string;
}> {
  const result = await mammoth.extractRawText({ buffer });
  return {
    plainText: normalizeText(result.value ?? ""),
  };
}

export async function parsePdfBuffer(buffer: Buffer): Promise<{
  plainText: string;
  pageCount: number;
}> {
  const result = await extractText(new Uint8Array(buffer), {
    mergePages: false,
  });
  const pages = Array.isArray(result.text)
    ? result.text.map((p) => p.trim()).filter(Boolean)
    : [];
  return {
    plainText: normalizeText(pages.join("\n\n")),
    pageCount: result.totalPages ?? pages.length,
  };
}
