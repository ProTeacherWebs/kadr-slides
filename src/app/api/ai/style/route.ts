import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicAiStatus } from "@/lib/ai/config";
import { AllProvidersFailedError, executeAiJsonTask } from "@/lib/ai/providers";
import { buildStylePrompts, parseGeneratedStyleResponse } from "@/lib/ai/prompts";
import { buildLocalCustomStyle } from "@/lib/layout/local-draft-builder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const StyleRequestSchema = z.object({
  prompt: z.string().min(1),
  provider: z.enum(["auto", "gemini", "groq"]).default("auto"),
  allowLocalFallback: z.boolean().default(true),
});

export async function POST(req: Request) {
  let body: z.infer<typeof StyleRequestSchema>;
  try {
    body = StyleRequestSchema.parse(await req.json());
  } catch (err) {
    return NextResponse.json(
      {
        error: "Некорректный промпт стиля",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 400 }
    );
  }

  const status = getPublicAiStatus();
  if (!status.anyConfigured && body.allowLocalFallback) {
    return NextResponse.json({
      theme: buildLocalCustomStyle(body.prompt),
      providerMeta: {
        providerUsed: "local",
        modelUsed: "local-style-builder",
        fallbackTriggered: true,
        fallbackReason:
          "API-ключи GEMINI_API_KEY и GROQ_API_KEY не настроены в .env.local",
        attemptedProviders: ["local"],
      },
    });
  }

  try {
    const { systemPrompt, userPrompt } = buildStylePrompts(body.prompt);
    const aiResult = await executeAiJsonTask({
      task: "style",
      preferredProvider: body.provider,
      systemPrompt,
      userPrompt,
      parse: parseGeneratedStyleResponse,
      signal: req.signal,
    });

    return NextResponse.json({
      theme: aiResult.data,
      providerMeta: aiResult.telemetry,
    });
  } catch (err) {
    if (err instanceof AllProvidersFailedError) {
      return NextResponse.json(
        {
          error: "Не удалось сгенерировать стиль через AI-провайдеров.",
          details: err.reasons.join("; "),
        },
        { status: 502 }
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Ошибка генерации стиля",
      },
      { status: 500 }
    );
  }
}
