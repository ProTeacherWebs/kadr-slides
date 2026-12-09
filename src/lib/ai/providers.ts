import {
  AiProviderId,
  ProviderTelemetry,
  ResolvedProvider,
} from "@/types/presentation";
import { getAiConfig } from "./config";

export type AiTaskKind = "generate" | "edit" | "style";

export class ProviderError extends Error {
  provider: "gemini" | "groq";
  statusCode?: number;

  constructor(
    provider: "gemini" | "groq",
    message: string,
    statusCode?: number
  ) {
    super(message);
    this.name = "ProviderError";
    this.provider = provider;
    this.statusCode = statusCode;
  }
}

export class AllProvidersFailedError extends Error {
  reasons: string[];

  constructor(reasons: string[]) {
    super(`Все AI-провайдеры завершились с ошибкой: ${reasons.join(" | ")}`);
    this.name = "AllProvidersFailedError";
    this.reasons = reasons;
  }
}

function formatProviderHttpError(
  provider: "gemini" | "groq",
  status: number,
  rawBody: string
): string {
  const label = provider === "gemini" ? "Gemini Hydrogen" : "Groq 120B";
  let parsedMessage = "";
  try {
    const json = JSON.parse(rawBody) as {
      error?: { message?: string };
      message?: string;
    };
    parsedMessage = json?.error?.message || json?.message || "";
  } catch {
    parsedMessage = rawBody.replace(/\s+/g, " ").trim();
  }

  if (status === 503) {
    return `${label} временно перегружен (HTTP 503)`;
  }
  if (status === 429) {
    return `${label}: превышен лимит запросов (HTTP 429)`;
  }
  if (status === 401 || status === 403) {
    return `${label}: неверный или ограниченный API-ключ (HTTP ${status})`;
  }
  if (status === 404) {
    return `${label}: указанная модель недоступна (HTTP 404)`;
  }
  const suffix = parsedMessage ? `: ${parsedMessage.slice(0, 140)}` : "";
  return `${label} вернул HTTP ${status}${suffix}`;
}

function combineSignals(parent?: AbortSignal, timeoutMs = 45000): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!parent) return timeoutSignal;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([parent, timeoutSignal]);
  }
  return parent;
}

export function extractJsonFromText(raw: string): unknown {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf("{");
    const endObj = cleaned.lastIndexOf("}");
    if (startObj >= 0 && endObj > startObj) {
      return JSON.parse(cleaned.slice(startObj, endObj + 1));
    }
    throw new Error("Не удалось извлечь корректный JSON из ответа модели");
  }
}

async function callGeminiJson(opts: {
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
}): Promise<{ model: string; json: unknown }> {
  const cfg = getAiConfig();
  if (!cfg.geminiApiKey) {
    throw new ProviderError("gemini", "GEMINI_API_KEY не задан");
  }

  const endpoint = `${cfg.geminiBaseUrl}/models/${encodeURIComponent(cfg.geminiModel)}:generateContent`;
  const isHydrogen = cfg.geminiModel.toLowerCase().includes("hydrogen");

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: 16384,
    responseMimeType: "application/json",
  };

  if (isHydrogen) {
    // Gemini 4 Hydrogen supports LOW/MEDIUM/HIGH/XHIGH (never thinking_budget or MINIMAL)
    generationConfig.thinkingConfig = {
      thinkingLevel: "LOW",
    };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": cfg.geminiApiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: opts.systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: opts.userPrompt }],
        },
      ],
      generationConfig,
    }),
    signal: combineSignals(opts.signal, 45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new ProviderError(
      "gemini",
      formatProviderHttpError("gemini", response.status, errText),
      response.status
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText =
    payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!rawText) {
    throw new ProviderError("gemini", "Пустой ответ от Gemini API");
  }

  try {
    return {
      model: cfg.geminiModel,
      json: extractJsonFromText(rawText),
    };
  } catch (err) {
    throw new ProviderError(
      "gemini",
      err instanceof Error ? err.message : "Невалидный JSON от Gemini"
    );
  }
}

async function callGroqJson(opts: {
  systemPrompt: string;
  userPrompt: string;
  signal?: AbortSignal;
}): Promise<{ model: string; json: unknown }> {
  const cfg = getAiConfig();
  if (!cfg.groqApiKey) {
    throw new ProviderError("groq", "GROQ_API_KEY не задан");
  }

  const endpoint = `${cfg.groqBaseUrl}/chat/completions`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.groqApiKey}`,
    },
    body: JSON.stringify({
      model: cfg.groqModel,
      messages: [
        { role: "system", content: opts.systemPrompt },
        { role: "user", content: opts.userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.35,
      max_tokens: 16384,
    }),
    signal: combineSignals(opts.signal, 45000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new ProviderError(
      "groq",
      formatProviderHttpError("groq", response.status, errText),
      response.status
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: { content?: string };
    }>;
  };

  const rawText = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!rawText) {
    throw new ProviderError("groq", "Пустой ответ от Groq API");
  }

  try {
    return {
      model: cfg.groqModel,
      json: extractJsonFromText(rawText),
    };
  } catch (err) {
    throw new ProviderError(
      "groq",
      err instanceof Error ? err.message : "Невалидный JSON от Groq"
    );
  }
}

function getProviderOrder(
  preferred: AiProviderId,
  task: AiTaskKind
): ("gemini" | "groq")[] {
  if (preferred === "gemini") return ["gemini", "groq"];
  if (preferred === "groq") return ["groq", "gemini"];
  return task === "edit" ? ["groq", "gemini"] : ["gemini", "groq"];
}

export async function executeAiJsonTask<T>(opts: {
  task: AiTaskKind;
  preferredProvider: AiProviderId;
  systemPrompt: string;
  userPrompt: string;
  parse: (raw: unknown) => T;
  signal?: AbortSignal;
}): Promise<{ data: T; telemetry: ProviderTelemetry }> {
  const order = getProviderOrder(opts.preferredProvider, opts.task);
  const attempted: ResolvedProvider[] = [];
  const reasons: string[] = [];

  for (let i = 0; i < order.length; i++) {
    const provider = order[i];
    attempted.push(provider);

    try {
      const result =
        provider === "gemini"
          ? await callGeminiJson({
              systemPrompt: opts.systemPrompt,
              userPrompt: opts.userPrompt,
              signal: opts.signal,
            })
          : await callGroqJson({
              systemPrompt: opts.systemPrompt,
              userPrompt: opts.userPrompt,
              signal: opts.signal,
            });

      const parsed = opts.parse(result.json);
      return {
        data: parsed,
        telemetry: {
          providerUsed: provider,
          modelUsed: result.model,
          fallbackTriggered: i > 0,
          fallbackReason: i > 0 ? reasons[0] : undefined,
          attemptedProviders: attempted,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      reasons.push(msg);
    }
  }

  throw new AllProvidersFailedError(reasons);
}
