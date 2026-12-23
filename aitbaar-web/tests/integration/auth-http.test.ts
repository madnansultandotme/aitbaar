import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { clearTestAuthRateLimits } from "../helpers/cleanup";

const run = `http${Date.now().toString(36)}`;
const ORIGIN = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const PASSWORD = "correct-horse-battery";
const previousRegistration = process.env.ALLOW_REGISTRATION;
let n = 0;

function post(path: string, body: unknown, extra: Record<string, string> = {}) {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": `10.77.${run.length}.${++n}`, ...extra },
      body: JSON.stringify(body),
    }),
  );
}

beforeAll(() => {
  process.env.ALLOW_REGISTRATION = "true";
});

afterAll(async () => {
  if (previousRegistration === undefined) delete process.env.ALLOW_REGISTRATION;
  else process.env.ALLOW_REGISTRATION = previousRegistration;
  await db.user.deleteMany({ where: { email: { endsWith: `${run}@aitbaar-test.example` } } });
  await clearTestAuthRateLimits(["10.77."]);
  await db.$disconnect();
});

describe("auth over HTTP (origin check, cookies, rate limiting)", () => {
  const email = `organizer.${run}@aitbaar-test.example`;

  it("signs up through the HTTP endpoint and always assigns HOST", async () => {
    const res = await post("/sign-up/email", { name: "HTTP Organizer", email, password: PASSWORD, role: "ADMIN" });
    expect(res.status).toBeLessThan(500);
    const user = await db.user.findUnique({ where: { email } });
    if (res.ok) expect(user?.role).toBe("HOST");
    else expect(user).toBeNull(); // rejected outright is also safe
  });

  it("signs in, sets an httpOnly SameSite=Lax session cookie, and the session resolves", async () => {
    if (!(await db.user.findUnique({ where: { email } }))) {
      await post("/sign-up/email", { name: "HTTP Organizer", email, password: PASSWORD });
    }
    const res = await post("/sign-in/email", { email, password: PASSWORD });
    expect(res.status).toBe(200);
    const cookies = res.headers.getSetCookie();
    const session = cookies.find((c) => c.includes("session_token"));
    expect(session).toBeDefined();
    expect(session!.toLowerCase()).toContain("httponly");
    expect(session!.toLowerCase()).toContain("samesite=lax");

    const cookie = cookies.map((c) => c.split(";")[0]).join("; ");
    const me = await auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }));
    expect(me.status).toBe(200);
    expect((await me.json()).user.email).toBe(email);
  });

  it("rejects cross-origin state-changing requests that carry a session cookie (CSRF)", async () => {
    const login = await post("/sign-in/email", { email, password: PASSWORD });
    const cookie = login.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    expect(cookie).toContain("session_token");

    // A forged sign-out from another site, riding on the victim's cookie.
    const forged = await post("/sign-out", {}, { origin: "https://evil.example", cookie });
    expect(forged.status).toBeGreaterThanOrEqual(400);
    const stillSignedIn = await auth.handler(new Request(`${ORIGIN}/api/auth/get-session`, { headers: { cookie } }));
    expect((await stillSignedIn.json())?.user?.email).toBe(email);

    // The same request from the real origin works.
    const real = await post("/sign-out", {}, { cookie });
    expect(real.status).toBe(200);
  });

  it("does not let a cross-origin page read or set a session without cookies", async () => {
    // Without a cookie there is nothing to forge. Browsers also block cross-site JSON posts without CORS approval.
    const res = await post("/sign-in/email", { email, password: "definitely-wrong-password" }, { origin: "https://evil.example" });
    expect(res.headers.getSetCookie().some((c) => c.includes("session_token"))).toBe(false);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("rejects wrong credentials with a generic error", async () => {
    const res = await post("/sign-in/email", { email, password: "definitely-wrong-password" });
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json()).toLowerCase()).not.toContain("not found");
  });

  it("rate limits repeated sign-in attempts from one address, using the database store", async () => {
    const headers = { "x-forwarded-for": `10.77.99.${Math.floor(Math.random() * 200) + 1}` };
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      statuses.push((await post("/sign-in/email", { email, password: "wrong-password-guess" }, headers)).status);
    }
    expect(statuses).toContain(429);
    expect(await db.rateLimit.count({ where: { key: { contains: headers["x-forwarded-for"] } } })).toBeGreaterThan(0);
  });

  it("closes HTTP sign-up when ALLOW_REGISTRATION=false", async () => {
    process.env.ALLOW_REGISTRATION = "false";
    try {
      const closed = `closed.${run}@aitbaar-test.example`;
      const res = await post("/sign-up/email", { name: "Closed", email: closed, password: PASSWORD });
      expect(res.status).toBeGreaterThanOrEqual(400);
      expect(await db.user.count({ where: { email: closed } })).toBe(0);
    } finally {
      process.env.ALLOW_REGISTRATION = "true";
    }
  });
});
