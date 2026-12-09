import { z } from "zod";
import { Deck, PresentationTheme } from "@/types/presentation";
import { resolveTheme } from "@/lib/themes/presets";
import { exportDeckToPdf } from "@/lib/export/pdf-exporter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ExportRequestSchema = z.object({
  deck: z.custom<Deck>(),
  customTheme: z.custom<PresentationTheme>().optional(),
});

export async function POST(req: Request) {
  try {
    const body = ExportRequestSchema.parse(await req.json());
    if (!body.deck || !Array.isArray(body.deck.slides)) {
      return new Response(JSON.stringify({ error: "Некорректная презентация" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const theme = resolveTheme(
      body.deck.themeId,
      body.customTheme ? [body.customTheme] : [],
      body.deck.customTheme ?? body.customTheme
    );

    const pdfBytes = await exportDeckToPdf(body.deck, theme);
    const safeBase = (body.deck.title || "presentation")
      .replace(/[\\/:*?"<>|]/g, "_")
      .slice(0, 60);
    const encodedName = encodeURIComponent(`${safeBase}.pdf`);

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="presentation.pdf"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error:
          err instanceof Error
            ? `Ошибка экспорта PDF: ${err.message}`
            : "Ошибка генерации PDF",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
