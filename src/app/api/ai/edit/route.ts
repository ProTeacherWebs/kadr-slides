import { NextResponse } from "next/server";
import { z } from "zod";
import {
  Deck,
  MAX_SLIDES,
  PresentationTheme,
  Slide,
} from "@/types/presentation";
import { getPublicAiStatus } from "@/lib/ai/config";
import { AllProvidersFailedError, executeAiJsonTask } from "@/lib/ai/providers";
import { buildEditPrompts, parseAiEditResponse } from "@/lib/ai/prompts";
import { resolveTheme } from "@/lib/themes/presets";
import { buildSlideFromDraft, reflowSlideToLayout } from "@/lib/layout/layouts";
import { enforceSlideOverflowGuard } from "@/lib/layout/overflow-engine";
import { simulateLocalAiEdit } from "@/lib/editor/local-ai-edit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EditRequestSchema = z.object({
  deck: z.custom<Deck>(),
  scope: z.enum(["element", "slide", "deck"]),
  slideId: z.string(),
  elementId: z.string().optional(),
  command: z.string().min(1),
  provider: z.enum(["auto", "gemini", "groq"]).default("auto"),
  customTheme: z.custom<PresentationTheme>().optional(),
  allowLocalFallback: z.boolean().default(true),
});

export async function POST(req: Request) {
  let body: z.infer<typeof EditRequestSchema>;
  try {
    body = EditRequestSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      {
        error: "Некорректные данные запроса правки",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 400 }
    );
  }

  const theme = resolveTheme(
    body.deck.themeId,
    body.customTheme ? [body.customTheme] : [],
    body.deck.customTheme ?? body.customTheme
  );

  const status = getPublicAiStatus();
  if (!status.anyConfigured && body.allowLocalFallback) {
    const localProposal = simulateLocalAiEdit({
      deck: body.deck,
      scope: body.scope,
      slideId: body.slideId,
      elementId: body.elementId,
      command: body.command,
      theme,
    });
    return NextResponse.json({
      summary: localProposal.summary,
      affectedSlideIds: localProposal.affectedSlideIds,
      afterSlides: localProposal.afterSlides,
      providerMeta: {
        ...localProposal.providerMeta,
        fallbackTriggered: true,
        fallbackReason:
          "API-ключи GEMINI_API_KEY и GROQ_API_KEY не настроены в .env.local",
      },
    });
  }

  try {
    const { systemPrompt, userPrompt } = buildEditPrompts({
      deck: body.deck,
      scope: body.scope,
      slideId: body.slideId,
      elementId: body.elementId,
      command: body.command,
    });

    const aiResult = await executeAiJsonTask({
      task: "edit",
      preferredProvider: body.provider,
      systemPrompt,
      userPrompt,
      parse: parseAiEditResponse,
      signal: req.signal,
    });

    let afterSlides: Slide[] = structuredClone(body.deck.slides);
    const affectedSlideIds: string[] = [];

    if (aiResult.data.mode === "append_slide") {
      for (const item of aiResult.data.slides) {
        if (afterSlides.length >= MAX_SLIDES) break;
        if (item.draft) {
          const built = buildSlideFromDraft(item.draft, theme, afterSlides.length);
          const guarded = enforceSlideOverflowGuard(built, theme, {
            maxTotalSlides: MAX_SLIDES,
            currentTotalSlides: afterSlides.length,
            reflowFn: reflowSlideToLayout,
          });
          afterSlides.push(guarded[0]);
          affectedSlideIds.push(guarded[0].id);
        }
      }
    } else {
      afterSlides = afterSlides.map((slide, idx) => {
        const match =
          aiResult.data.slides.find((s) => s.targetSlideId === slide.id) ??
          (aiResult.data.slides.length === 1 && slide.id === body.slideId
            ? aiResult.data.slides[0]
            : undefined);

        if (!match) return slide;
        affectedSlideIds.push(slide.id);

        if (match.draft) {
          const rebuilt = buildSlideFromDraft(match.draft, theme, idx);
          const preserved: Slide = { ...rebuilt, id: slide.id, notes: slide.notes };
          return enforceSlideOverflowGuard(preserved, theme, {
            maxTotalSlides: MAX_SLIDES,
            currentTotalSlides: afterSlides.length,
            reflowFn: reflowSlideToLayout,
          })[0];
        }

        if (match.textPatches) {
          const patches = match.textPatches;
          const patchedSlide: Slide = {
            ...slide,
            elements: slide.elements.map((el) => {
              if (el.type !== "text") return el;
              const nextText = patches[el.id];
              return typeof nextText === "string"
                ? { ...el, text: nextText }
                : el;
            }),
          };
          return enforceSlideOverflowGuard(patchedSlide, theme, {
            maxTotalSlides: MAX_SLIDES,
            currentTotalSlides: afterSlides.length,
            reflowFn: reflowSlideToLayout,
          })[0];
        }

        return slide;
      });
    }

    return NextResponse.json({
      summary: aiResult.data.summary,
      affectedSlideIds,
      afterSlides,
      providerMeta: aiResult.telemetry,
    });
  } catch (err) {
    if (err instanceof AllProvidersFailedError) {
      return NextResponse.json(
        {
          error: "Оба AI-провайдера не смогли выполнить правку.",
          details: err.reasons.join("; "),
        },
        { status: 502 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Ошибка выполнения AI-правки",
      },
      { status: 500 }
    );
  }
}
