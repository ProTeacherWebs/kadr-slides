export interface AiConfig {
  geminiApiKey: string;
  geminiModel: string;
  geminiBaseUrl: string;
  groqApiKey: string;
  groqBaseUrl: string;
  groqModel: string;
}

export interface PublicAiStatus {
  gemini: {
    configured: boolean;
    model: string;
  };
  groq: {
    configured: boolean;
    model: string;
    baseUrl: string;
  };
  anyConfigured: boolean;
  defaultGenerateProvider: "gemini";
  defaultEditProvider: "groq";
}

export function getAiConfig(): AiConfig {
  return {
    geminiApiKey: (process.env.GEMINI_API_KEY ?? "").trim(),
    geminiModel:
      (process.env.GEMINI_MODEL ?? "gemini-4-hydrogen").trim() ||
      "gemini-4-hydrogen",
    geminiBaseUrl: (
      process.env.GEMINI_BASE_URL ??
      "https://generativelanguage.googleapis.com/v1beta"
    )
      .trim()
      .replace(/\/+$/, ""),
    groqApiKey: (process.env.GROQ_API_KEY ?? "").trim(),
    groqBaseUrl: (
      process.env.GROQ_BASE_URL ?? "https://api.groq.com/openai/v1"
    )
      .trim()
      .replace(/\/+$/, ""),
    groqModel:
      (process.env.GROQ_MODEL ?? "openai/gpt-oss-120b").trim() ||
      "openai/gpt-oss-120b",
  };
}

export function getPublicAiStatus(): PublicAiStatus {
  const cfg = getAiConfig();
  const geminiConfigured = Boolean(cfg.geminiApiKey);
  const groqConfigured = Boolean(cfg.groqApiKey);

  return {
    gemini: {
      configured: geminiConfigured,
      model: cfg.geminiModel,
    },
    groq: {
      configured: groqConfigured,
      model: cfg.groqModel,
      baseUrl: cfg.groqBaseUrl,
    },
    anyConfigured: geminiConfigured || groqConfigured,
    defaultGenerateProvider: "gemini",
    defaultEditProvider: "groq",
  };
}
