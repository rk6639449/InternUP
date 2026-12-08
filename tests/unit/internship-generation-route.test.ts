import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/ai/internship/generate/route";
import { requestStructuredOutput } from "@/lib/ai/provider";
import { createServiceClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/skills/server", () => ({ loadSkillCatalog: async () => ({ skills: [], categories: [] }) }));
vi.mock("@/lib/ai/provider", async (importOriginal) => ({
  ...await importOriginal<object>(), requestStructuredOutput: vi.fn(),
}));

const actor = "11111111-1111-4111-8111-111111111111";
const organization = "22222222-2222-4222-8222-222222222222";
const rpc = vi.fn();
const insert = vi.fn();
const query = vi.fn();
const getUser = vi.fn();

function send(body: object, headers?: Record<string, string>) {
  return POST(new Request("http://localhost/api/ai/internship/generate", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }));
}

const good = { description: "Need a reporting intern to organize spreadsheets.", language: "en-IN" };

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "unit-test-key");
  getUser.mockResolvedValue({ data: { user: { id: actor } } });
  query.mockImplementation((table: string) => {
    const chain = {
      select: vi.fn(), eq: vi.fn(), in: vi.fn(), order: vi.fn(), limit: vi.fn(),
      maybeSingle: vi.fn().mockResolvedValue({ data: table === "profiles"
        ? { role: "employer", account_status: "active" } : { employer_profile_id: organization } }),
    };
    for (const method of ["select", "eq", "in", "order", "limit"] as const) chain[method].mockReturnValue(chain);
    return chain;
  });
  rpc.mockReturnValue({ abortSignal: vi.fn().mockResolvedValue({ data: 0 }) });
  insert.mockReturnValue({ abortSignal: vi.fn().mockResolvedValue({}) });
  vi.mocked(createClient).mockResolvedValue({ auth: { getUser }, from: query } as unknown as Awaited<ReturnType<typeof createClient>>);
  vi.mocked(createServiceClient).mockReturnValue({ rpc, from: () => ({ insert }) } as unknown as ReturnType<typeof createServiceClient>);
});

describe("internship generation API", () => {
  it("returns 401 for an anonymous request before creating a privileged client", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await send(good)).status).toBe(401);
    expect(createServiceClient).not.toHaveBeenCalled();
  });

  it.each([["student", "active"], ["employer", "suspended"]])("returns 403 for %s with status %s", async (role, account_status) => {
    const client = query("profiles");
    client.maybeSingle.mockResolvedValue({ data: { role, account_status } });
    query.mockReturnValueOnce(client);
    expect((await send(good)).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("requires a membership and rejects a caller-supplied organization ID", async () => {
    const members = query("employer_memberships");
    members.maybeSingle.mockResolvedValue({ data: null });
    query.mockReturnValueOnce(query("profiles")).mockReturnValueOnce(members);
    expect((await send(good)).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
    expect((await send({ ...good, employerId: "different organization" })).status).toBe(400);
    expect(requestStructuredOutput).not.toHaveBeenCalled();
  });

  it("rejects oversized streamed bodies without spending a provider call", async () => {
    expect((await send({ ...good, description: "x".repeat(40_000) })).status).toBe(413);
    expect(requestStructuredOutput).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("returns persistent retry information and logs only safe decision metadata", async () => {
    rpc.mockReturnValueOnce({ abortSignal: vi.fn().mockResolvedValue({ data: 42 }) });
    const response = await send(good);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("42");
    expect(await response.json()).toMatchObject({ code: "RATE_LIMIT", retryAfter: 42 });
    expect(rpc).toHaveBeenCalledWith("reserve_internship_ai_usage", {
      p_actor: actor, p_employer: organization, p_kind: "request", p_per_minute: 5, p_per_day: 50,
    });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      action: "internship.ai.rate_limited", actor_profile_id: actor, entity_id: organization, request_id: expect.any(String),
    }));
    expect(JSON.stringify(insert.mock.calls)).not.toContain(good.description);
    expect(requestStructuredOutput).not.toHaveBeenCalled();
  });

  it("fails closed when the quota check cannot complete", async () => {
    rpc.mockReturnValueOnce({ abortSignal: vi.fn().mockResolvedValue({ error: { code: "unavailable" } }) });
    const response = await send(good);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "QUOTA_UNAVAILABLE" });
    expect(requestStructuredOutput).not.toHaveBeenCalled();
  });
});
