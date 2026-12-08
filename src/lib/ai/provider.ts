export class AiProviderError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "AiProviderError";
  }
}

export async function requestStructuredOutput(input: {
  name: string;
  instructions: string;
  content: string;
  schema: Record<string, unknown>;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiProviderError("AI provider is not configured.");
  const model = encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash");
  const signal = AbortSignal.timeout(25_000);
  const send = () => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: input.instructions }] },
      contents: [{ role: "user", parts: [{ text: input.content }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: input.schema },
    }),
  });
  let response: Response;
  try {
    response = await send();
    if (response.status === 503) {
      await response.body?.cancel();
      await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 250));
      response = await send();
    }
  } catch {
    throw new AiProviderError("AI provider request failed.");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new AiProviderError("Gemini rejected the request.", response.status);
  }
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new AiProviderError("AI provider returned invalid JSON.", response.status);
  }
  type GeminiResult = { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const parts = result && typeof result === "object" ? (result as GeminiResult).candidates?.[0]?.content?.parts : undefined;
  const text = parts?.filter((part) => !part.thought).map((part) => part.text ?? "").join("");
  if (!text) {
    throw new AiProviderError("AI provider returned no structured content.", response.status);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AiProviderError("AI provider returned invalid structured content.", response.status);
  }
}
