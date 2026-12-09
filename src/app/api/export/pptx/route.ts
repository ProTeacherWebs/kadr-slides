import { z } from "zod";
import { Deck, PresentationTheme } from "@/types/presentation";
import { resolveTheme } from "@/lib/themes/presets";
import { exportDeckToPptx } from "@/lib/export/pptx-exporter";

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

    const pptxBuffer = await exportDeckToPptx(body.deck, theme);
    const safeBase = (body.deck.title || "presentation")
      .replace(/[\\/:*?"<>|]/g, "_")
      .slice(0, 60);
    const encodedName = encodeURIComponent(`${safeBase}.pptx`);

    return new Response(new Uint8Array(pptxBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="presentation.pptx"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error:
          err instanceof Error
            ? `Ошибка экспорта PPTX: ${err.message}`
            : "Ошибка генерации PPTX",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
