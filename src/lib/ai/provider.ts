export class AiProviderError extends Error {
  constructor(message: string, readonly status?: number, readonly kind: "upstream" | "invalid" | "safety" | "timeout" = "upstream") {
    super(message);
    this.name = "AiProviderError";
  }
}

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

type StructuredRequest = {
  name: string;
  instructions: string;
  content: string;
  schema: Record<string, unknown>;
};

export function configuredGeminiModel() {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export async function requestStructuredOutput(input: StructuredRequest, attempt?: { signal: AbortSignal; model: string }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiProviderError("AI provider is not configured.");
  let model = attempt?.model ?? configuredGeminiModel();
  const signal = attempt?.signal ?? AbortSignal.timeout(25_000);
  const send = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: input.instructions }] },
      contents: [{ role: "user", parts: [{ text: input.content }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: input.schema,
        ...(attempt ? { maxOutputTokens: 4096 } : {}) },
    }),
  });
  let response: Response;
  try {
    response = await send();
    if (!attempt && response.status === 404 && model !== DEFAULT_GEMINI_MODEL) {
      await response.body?.cancel();
      model = DEFAULT_GEMINI_MODEL;
      response = await send();
    }
    if (!attempt && response.status === 503) {
      await response.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 250));
      response = await send();
    }
  } catch {
    throw new AiProviderError("AI provider request failed.", undefined, signal.aborted ? "timeout" : "upstream");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new AiProviderError("Gemini rejected the request.", response.status);
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new AiProviderError("AI provider returned invalid JSON.", response.status, signal.aborted ? "timeout" : "invalid");
  }
  type GeminiResult = {
    promptFeedback?: { blockReason?: string };
    candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
  };
  const payload = result && typeof result === "object" ? result as GeminiResult : undefined;
  const candidate = payload?.candidates?.[0];
  if (attempt && (payload?.promptFeedback?.blockReason || ["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY", "MODEL_ARMOR"].includes(candidate?.finishReason ?? ""))) {
    throw new AiProviderError("AI provider blocked this request.", response.status, "safety");
  }
  if (attempt && (payload?.candidates?.length !== 1 || candidate?.finishReason !== "STOP")) {
    throw new AiProviderError("AI provider did not finish a single draft.", response.status, "invalid");
  }
  const parts = candidate?.content?.parts;
  const text = Array.isArray(parts) ? parts.filter((part) => !part.thought && typeof part.text === "string").map((part) => part.text).join("") : undefined;
  if (!text) {
    throw new AiProviderError("AI provider returned no structured content.", response.status, "invalid");
  }
  try {
    return { output: JSON.parse(text) as unknown, model, usage: payload?.usageMetadata };
  } catch {
    throw new AiProviderError("AI provider returned invalid structured content.", response.status, "invalid");
  }
}
