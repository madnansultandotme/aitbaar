import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "@/lib/security/csrf";
import { AppError } from "@/lib/errors";

const req = (headers: Record<string, string>, url = "https://app.example/api/events") =>
  new Request(url, { method: "POST", headers });

describe("assertSameOrigin", () => {
  it("allows same-origin browser requests", () => {
    expect(() => assertSameOrigin(req({ origin: "https://app.example" }))).not.toThrow();
    expect(() => assertSameOrigin(req({ origin: "https://app.example", "sec-fetch-site": "same-origin" }))).not.toThrow();
  });

  it("allows requests with no Origin header (no ambient browser cookies)", () => {
    expect(() => assertSameOrigin(req({}))).not.toThrow();
  });

  it("blocks another site", () => {
    expect(() => assertSameOrigin(req({ origin: "https://evil.example" }))).toThrow(AppError);
    expect(() => assertSameOrigin(req({ origin: "https://app.example.evil.example" }))).toThrow(AppError);
    expect(() => assertSameOrigin(req({ origin: "http://app.example:8080" }))).toThrow(AppError);
  });

  it("blocks requests the browser marks as cross-site, even without an Origin", () => {
    expect(() => assertSameOrigin(req({ "sec-fetch-site": "cross-site" }))).toThrow(AppError);
  });

  it("blocks a malformed or null origin", () => {
    expect(() => assertSameOrigin(req({ origin: "null" }))).toThrow(AppError);
    expect(() => assertSameOrigin(req({ origin: "not a url" }))).toThrow(AppError);
  });

  it("returns FORBIDDEN so route handlers answer 403", () => {
    try {
      assertSameOrigin(req({ origin: "https://evil.example" }));
      expect.unreachable();
    } catch (e) {
      expect((e as AppError).code).toBe("FORBIDDEN");
      expect((e as AppError).status).toBe(403);
    }
  });

  it("is enforced by the state-changing route handlers before any auth or database work", async () => {
    const { POST: createEvent } = await import("@/app/api/events/route");
    const { POST: generate } = await import("@/app/api/certificates/generate/route");
    const { POST: revoke } = await import("@/app/api/certificates/[certificateId]/revoke/route");
    const forged = () =>
      new Request("https://app.example/x", {
        method: "POST",
        headers: { origin: "https://evil.example", "content-type": "application/json" },
        body: "{}",
      });
    expect((await createEvent(forged())).status).toBe(403);
    expect((await generate(forged())).status).toBe(403);
    expect((await revoke(forged(), { params: Promise.resolve({ certificateId: "CERT-AAA-2026-000001" }) })).status).toBe(403);
  });
});
