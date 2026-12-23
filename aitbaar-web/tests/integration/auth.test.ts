import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db/client";
import { createPrisma, upsertCredentialUser } from "../../prisma/lib";
import { clearTestAuthRateLimits } from "../helpers/cleanup";

const run = `auth${Date.now().toString(36)}`;
const email = (n: string) => `${n}.${run}@aitbaar-test.example`;
const PASSWORD = "correct-horse-battery";
const previousRegistration = process.env.ALLOW_REGISTRATION;

beforeAll(() => {
  process.env.ALLOW_REGISTRATION = "true";
});

afterAll(async () => {
  if (previousRegistration === undefined) delete process.env.ALLOW_REGISTRATION;
  else process.env.ALLOW_REGISTRATION = previousRegistration;
  await db.user.deleteMany({ where: { email: { endsWith: `${run}@aitbaar-test.example` } } }); // cascades sessions and accounts
  await clearTestAuthRateLimits();
  await db.$disconnect();
});

async function signUp(name: string, extra: Record<string, unknown> = {}) {
  return auth.api.signUpEmail({ body: { name: `${name} Tester`, email: email(name), password: PASSWORD, ...extra } });
}

describe("organizer sign-up and sign-in (Better Auth)", () => {
  it("creates an organizer as HOST with a hashed password", async () => {
    const res = await signUp("alice");
    expect(res.user.email).toBe(email("alice"));
    const user = await db.user.findUniqueOrThrow({ where: { email: email("alice") } });
    expect(user.role).toBe("HOST");
    const account = await db.account.findFirstOrThrow({ where: { userId: user.id, providerId: "credential" } });
    expect(account.password).toBeTruthy();
    expect(account.password).not.toContain(PASSWORD);
  });

  it("cannot be used to become platform admin", async () => {
    const attempt = await signUp("mallory", { role: "ADMIN" }).then(
      () => "created",
      () => "rejected",
    );
    const user = await db.user.findUnique({ where: { email: email("mallory") } });
    if (attempt === "created") expect(user?.role).toBe("HOST");
    else expect(user?.role ?? "HOST").not.toBe("ADMIN");
  });

  it("rejects duplicate emails and weak passwords", async () => {
    await expect(signUp("alice")).rejects.toBeDefined();
    await expect(
      auth.api.signUpEmail({ body: { name: "Weak", email: email("weak"), password: "short" } }),
    ).rejects.toBeDefined();
    expect(await db.user.count({ where: { email: email("weak") } })).toBe(0);
  });

  it("signs in with the right password and issues a working session", async () => {
    const { headers, response } = await auth.api.signInEmail({
      body: { email: email("alice"), password: PASSWORD },
      returnHeaders: true,
    });
    expect(response.user.email).toBe(email("alice"));
    const cookie = headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    expect(cookie).toContain("session_token");
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.email).toBe(email("alice"));
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });

  it("rejects a wrong password and an unknown account the same way", async () => {
    const wrong = await auth.api
      .signInEmail({ body: { email: email("alice"), password: "not-the-password" } })
      .catch((e) => e);
    const unknown = await auth.api
      .signInEmail({ body: { email: email("ghost"), password: PASSWORD } })
      .catch((e) => e);
    expect(wrong).toBeInstanceOf(Error);
    expect(unknown).toBeInstanceOf(Error);
    expect(String(wrong.message)).toBe(String(unknown.message));
  });

  it("closes sign-up when ALLOW_REGISTRATION=false", async () => {
    process.env.ALLOW_REGISTRATION = "false";
    try {
      await expect(signUp("closed")).rejects.toBeDefined();
      expect(await db.user.count({ where: { email: email("closed") } })).toBe(0);
    } finally {
      process.env.ALLOW_REGISTRATION = "true";
    }
  });
});

describe("platform admin setup script", () => {
  it("creates an ADMIN whose password signs in through Better Auth", async () => {
    const prisma = createPrisma();
    try {
      const created = await upsertCredentialUser(prisma, {
        name: "Setup Admin",
        email: email("setupadmin").toUpperCase(),
        password: PASSWORD,
        role: "ADMIN",
      });
      expect(created.created).toBe(true);
      expect(created.email).toBe(email("setupadmin"));
      const res = await auth.api.signInEmail({ body: { email: email("setupadmin"), password: PASSWORD } });
      expect(res.user.email).toBe(email("setupadmin"));
      expect((await db.user.findUniqueOrThrow({ where: { email: email("setupadmin") } })).role).toBe("ADMIN");

      // Running it again updates in place (idempotent) and a new password takes effect.
      const again = await upsertCredentialUser(prisma, {
        name: "Setup Admin",
        email: email("setupadmin"),
        password: `${PASSWORD}-2`,
        role: "ADMIN",
      });
      expect(again.created).toBe(false);
      expect(await db.user.count({ where: { email: email("setupadmin") } })).toBe(1);
      await expect(auth.api.signInEmail({ body: { email: email("setupadmin"), password: PASSWORD } })).rejects.toBeDefined();
      await expect(
        auth.api.signInEmail({ body: { email: email("setupadmin"), password: `${PASSWORD}-2` } }),
      ).resolves.toBeDefined();
    } finally {
      await prisma.$disconnect();
    }
  });
});
