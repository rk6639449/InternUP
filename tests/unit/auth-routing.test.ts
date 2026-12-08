import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/lib/auth/server";

describe("safe internal redirects", () => {
  it("accepts a same-origin path", () => expect(safeInternalPath("/student/dashboard")).toBe("/student/dashboard"));
  it("rejects absolute and protocol-relative URLs", () => {
    expect(safeInternalPath("https://evil.test")).toBe("/");
    expect(safeInternalPath("//evil.test")).toBe("/");
  });
  it("rejects backslash paths", () => expect(safeInternalPath("/\\evil.test")).toBe("/"));
});
