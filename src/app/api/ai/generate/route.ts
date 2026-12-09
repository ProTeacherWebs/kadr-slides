import { z } from "zod";
import {
  MAX_SLIDES,
  MIN_SLIDES,
  PresentationTheme,
  ProviderTelemetry,
  Slide,
} from "@/types/presentation";
import { getPublicAiStatus } from "@/lib/ai/config";
import { AllProvidersFailedError, executeAiJsonTask } from "@/lib/ai/providers";
import {
  buildGenerationPrompts,
  parseGeneratedDeckResponse,
} from "@/lib/ai/prompts";
import { resolveTheme } from "@/lib/themes/presets";
import { buildSlideFromDraft, reflowSlideToLayout } from "@/lib/layout/layouts";
import { enforceDeckOverflowGuard } from "@/lib/layout/overflow-engine";
import { buildLocalDeckSlides } from "@/lib/layout/local-draft-builder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RequestSchema = z.object({
  topic: z.string().default(""),
  sourceText: z.string().default(""),
  slideCount: z.coerce.number().int().min(MIN_SLIDES).max(MAX_SLIDES).default(8),
  mode: z.enum(["preserve", "rework"]).default("rework"),
  themeId: z.string().default("editorial"),
  customTheme: z.custom<PresentationTheme>().optional(),
  provider: z.enum(["auto", "gemini", "groq"]).default("auto"),
  allowLocalFallback: z.boolean().default(true),
});

function formatSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: Request) {
  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await req.json());
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: "Некорректные параметры запроса",
        details: err instanceof Error ? err.message : String(err),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const theme = resolveTheme(
    body.themeId,
    body.customTheme ? [body.customTheme] : [],
    body.customTheme
  );

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(formatSse(event, data)));
      };

      try {
        send("status", {
          step: "init",
          message: "Подготовка структуры и выбор провайдера…",
        });

        let title = body.topic.trim() || "Новая презентация";
        let slides: Slide[] = [];
        let providerMeta: ProviderTelemetry;

        const status = getPublicAiStatus();
        if (!status.anyConfigured && body.allowLocalFallback) {
          const local = buildLocalDeckSlides({
            topic: body.topic,
            sourceText: body.sourceText,
            slideCount: body.slideCount,
            mode: body.mode,
            theme,
          });
          title = local.title;
          slides = local.slides;
          providerMeta = {
            providerUsed: "local",
            modelUsed: "local-offline-builder",
            fallbackTriggered: true,
            fallbackReason:
              "API-ключи GEMINI_API_KEY и GROQ_API_KEY не настроены в .env.local",
            attemptedProviders: ["local"],
          };
        } else {
          try {
            const { systemPrompt, userPrompt } = buildGenerationPrompts({
              topic: body.topic,
              sourceText: body.sourceText,
              slideCount: body.slideCount,
              mode: body.mode,
            });

            send("status", {
              step: "llm",
              message: "Генерация структуры и контента слайдов…",
            });

            const aiResult = await executeAiJsonTask({
              task: "generate",
              preferredProvider: body.provider,
              systemPrompt,
              userPrompt,
              parse: parseGeneratedDeckResponse,
              signal: req.signal,
            });

            title = aiResult.data.title || title;
            providerMeta = aiResult.telemetry;

            const rawSlides = aiResult.data.slides
              .slice(0, body.slideCount)
              .map((draft, idx) => buildSlideFromDraft(draft, theme, idx));

            slides = enforceDeckOverflowGuard(
              rawSlides,
              theme,
              MAX_SLIDES,
              reflowSlideToLayout
            );
          } catch (err) {
            if (err instanceof AllProvidersFailedError) {
              send("error", {
                code: "PROVIDERS_FAILED",
                message:
                  "Оба AI-провайдера (Gemini Hydrogen и Groq) вернули ошибку или недоступны.",
                details: err.reasons.join("; "),
              });
              controller.close();
              return;
            }
            throw err;
          }
        }

        send("outline", {
          title,
          totalSlides: slides.length,
          providerMeta,
        });

        for (let i = 0; i < slides.length; i++) {
          send("slide", {
            index: i,
            total: slides.length,
            slide: slides[i],
          });
          await new Promise((r) => setTimeout(r, 45));
        }

        send("done", {
          title,
          slides,
          providerMeta,
        });
      } catch (err) {
        send("error", {
          code: "GENERATION_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Внутренняя ошибка при генерации презентации",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
