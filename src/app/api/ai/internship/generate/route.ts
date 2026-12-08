import { NextResponse } from "next/server";
import { configuredGeminiModel, requestStructuredOutput } from "@/lib/ai/provider";
import { generateInternship } from "@/lib/internships/generation/generate";
import { internshipGenerationLimits } from "@/lib/internships/generation/limits";
import { loadSkillCatalog } from "@/lib/skills/server";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { generationInputSchema } from "@/lib/validations/internship-generation";

export const maxDuration = 45;

const unavailable = "Internship generation is temporarily unavailable. You can continue with manual posting.";
const limited = "You’ve reached the generation limit. Try again later or create an internship manually.";

async function readInput(request: Request, ceiling: number, signal: AbortSignal) {
  if (Number(request.headers.get("content-length")) > ceiling) return { tooLarge: true as const };
  if (!request.body) return {};
  const reader = request.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", cancel, { once: true });
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > ceiling) {
        cancel();
        return { tooLarge: true as const };
      }
      body += decoder.decode(value, { stream: true });
    }
    return { data: JSON.parse(body + decoder.decode()) as unknown };
  } catch {
    return {};
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = crypto.randomUUID();
  const reply = (body: object, status: number, retryAfter?: number) => NextResponse.json({ ...body, requestId }, {
    status,
    headers: { "Cache-Control": "no-store", ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) },
  });
  const s = await createClient();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return reply({ error: "Sign in to use internship generation." }, 401);
  const { data: profile } = await s.from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer" || profile.account_status !== "active") return reply({ error: "Active employer account required." }, 403);
  const { data: membership } = await s.from("employer_memberships").select("employer_profile_id")
    .eq("user_id", user.id).eq("is_active", true).in("membership_role", ["owner", "recruiter"])
    .order("membership_role").order("created_at").limit(1).maybeSingle();
  if (!membership) return reply({ error: "Join an employer organization before generating a draft." }, 403);

  let service;
  try {
    service = createServiceClient();
  } catch {
    return reply({ error: unavailable, code: "QUOTA_UNAVAILABLE" }, 503);
  }
  const actor = user.id;
  const organization = membership.employer_profile_id;
  const limits = internshipGenerationLimits();
  const model = configuredGeminiModel();
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(limits.timeoutMs)]);
  const reserve = async (kind: "request" | "provider", abort: AbortSignal) => {
    const { data, error } = await service.rpc("reserve_internship_ai_usage", {
      p_actor: actor, p_employer: organization, p_kind: kind, p_per_minute: limits.perMinute, p_per_day: limits.perDay,
    }).abortSignal(abort);
    if (error || typeof data !== "number") throw new Error("AI usage check unavailable");
    return data;
  };
  const audit = async (decision: "generated" | "rejected" | "rate_limited" | "failed", reason: string | null, calls = 0, usage?: object) => {
    try {
      const { error } = await service.from("audit_logs").insert({
        actor_profile_id: actor, action: "internship.ai." + decision,
        entity_type: "employer_profile", entity_id: organization, request_id: requestId,
        safe_metadata: { reason, model, duration_ms: Math.round(performance.now() - started), provider_calls: calls, usage },
      }).abortSignal(AbortSignal.timeout(1500));
      if (error && error.code !== "23505") console.error("Internship AI audit unavailable", { requestId, decision, code: error.code });
    } catch {
      console.error("Internship AI audit unavailable", { requestId, decision });
    }
  };

  try {
    const retryAfter = await reserve("request", signal);
    if (retryAfter) {
      await audit("rate_limited", "RATE_LIMIT");
      return reply({ error: limited, code: "RATE_LIMIT", retryAfter }, 429, retryAfter);
    }
  } catch {
    await audit("failed", "QUOTA_UNAVAILABLE");
    return reply({ error: unavailable, code: "QUOTA_UNAVAILABLE" }, 503);
  }

  const body = await readInput(request, limits.maxChars * 12 + 512, signal);
  if (signal.aborted) {
    await audit("failed", "TIMEOUT");
    return reply({ code: "TIMEOUT", error: "The draft took too long. Try again or continue with manual posting." }, 504);
  }
  const input = generationInputSchema(limits.minChars, limits.maxChars).safeParse(body.data);
  if (!input.success) {
    await audit("rejected", "INVALID_INPUT");
    return reply({
      code: "INVALID_INPUT",
      error: "Describe the internship using " + limits.minChars + " to " + limits.maxChars + " characters and choose English, Hindi, or Hinglish.",
    }, body.tooLarge ? 413 : 400);
  }
  if (!process.env.GEMINI_API_KEY) {
    await audit("failed", "UNAVAILABLE");
    return reply({ error: unavailable, code: "UNAVAILABLE" }, 503);
  }

  const { result, calls, usage } = await generateInternship(input.data, () => loadSkillCatalog(s, signal), {
    request: requestStructuredOutput, reserveProviderCall: (abort) => reserve("provider", abort),
    signal, model, retries: limits.retries,
  });
  if (result.ok) {
    await audit("generated", null, calls, usage);
    return reply(result.data, 200);
  }
  await audit(result.status === 429 ? "rate_limited" : result.status >= 500 ? "failed" : "rejected", result.code, calls, usage);
  return reply({
    error: result.error, code: result.code, ...(result.retryAfter ? { retryAfter: result.retryAfter } : {}),
  }, result.status, result.retryAfter);
}
