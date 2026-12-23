import { describe, expect, it } from "vitest";
import { POST as generate } from "@/app/api/certificates/generate/route";
import { POST as eligibility } from "@/app/api/certificates/eligibility/route";

const post = (headers: Record<string, string>, body: unknown) =>
  new Request("https://app.example/api/certificates/generate", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

describe("certificate API routes", () => {
  it("reject a request from another site before touching the session or the database", async () => {
    for (const route of [generate, eligibility]) {
      const res = await route(post({ origin: "https://evil.example" }, { eventId: "e1", kind: "COMPLETION" }));
      expect(res.status).toBe(403);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
    const crossSite = await generate(post({ "sec-fetch-site": "cross-site" }, { eventId: "e1" }));
    expect(crossSite.status).toBe(403);
  });

  it("never read the participant from the request body", async () => {
    // The route handlers only look the participant up from the verified session cookie, so a participantId
    // in the body has nowhere to go. Checked here at the source, since a unit test has no request scope
    // to read cookies from (the OTP and session behaviour is covered against the real database elsewhere).
    const { readFileSync } = await import("node:fs");
    for (const file of ["generate", "eligibility"]) {
      const source = readFileSync(`src/app/api/certificates/${file}/route.ts`, "utf8");
      expect(source, file).toContain("requireParticipant()");
      expect(source, file).not.toMatch(/body\.data\.participantId|participantId:\s*body/);
    }
  });
});
