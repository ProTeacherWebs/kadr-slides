import { NextResponse } from "next/server";
import { importPptxBuffer } from "@/lib/pptx-import";
import { parseDocxBuffer, parsePdfBuffer } from "@/lib/import/document-parsers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const entry = formData.get("file");

    if (!entry || !(entry instanceof File)) {
      return NextResponse.json(
        { error: "Файл не передан в запросе." },
        { status: 400 }
      );
    }

    if (entry.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Размер файла превышает 25 МБ." },
        { status: 400 }
      );
    }

    const fileName = entry.name || "document";
    const lower = fileName.toLowerCase();
    const arrayBuffer = await entry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (lower.endsWith(".pptx")) {
      const result = await importPptxBuffer(buffer, fileName);
      return NextResponse.json({
        kind: "pptx",
        title: result.title,
        slideCount: result.slides.length,
        plainText: result.plainText,
        preservedSlides: result.slides,
        preservedTheme: result.extractedTheme,
        warnings: result.warnings,
      });
    }

    if (lower.endsWith(".docx")) {
      const result = await parseDocxBuffer(buffer);
      return NextResponse.json({
        kind: "docx",
        title: fileName.replace(/\.docx$/i, ""),
        plainText: result.plainText,
        characterCount: result.plainText.length,
      });
    }

    if (lower.endsWith(".pdf")) {
      const result = await parsePdfBuffer(buffer);
      return NextResponse.json({
        kind: "pdf",
        title: fileName.replace(/\.pdf$/i, ""),
        plainText: result.plainText,
        pageCount: result.pageCount,
        characterCount: result.plainText.length,
      });
    }

    if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      const text = buffer.toString("utf-8").trim();
      return NextResponse.json({
        kind: "text",
        title: fileName.replace(/\.(txt|md)$/i, ""),
        plainText: text,
        characterCount: text.length,
      });
    }

    return NextResponse.json(
      {
        error:
          "Неподдерживаемый формат файла. Используйте .docx, .pdf или .pptx.",
      },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Ошибка разбора файла: ${err.message}`
            : "Не удалось обработать загруженный файл.",
      },
      { status: 500 }
    );
  }
}
