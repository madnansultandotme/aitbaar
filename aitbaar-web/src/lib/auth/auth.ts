import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor, magicLink } from "better-auth/plugins";
import { db } from "@/lib/db/client";
import { sendEmail } from "@/lib/email";
import { consumeRateLimit, ipFromHeaders, peekRateLimit, RATE_LIMITS } from "@/lib/security/rate-limit";
import { sha256 } from "@/lib/security/tokens";
import { ensureOrganizerProfile } from "@/server/services/organizer-profile.service";
import { writeAudit } from "@/server/services/audit.service";

// F-19: never run production on a missing secret (Better Auth would fall back to a default).
if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_SECRET) {
  throw new Error("BETTER_AUTH_SECRET must be set in production.");
}

/**
 * Email verification is required in production unless explicitly switched off with
 * REQUIRE_EMAIL_VERIFICATION=false; elsewhere it is opt-in with REQUIRE_EMAIL_VERIFICATION=true.
 * With it on, sign-up also answers the same way for new and existing emails (no account enumeration).
 */
export const emailVerificationRequired =
  process.env.REQUIRE_EMAIL_VERIFICATION === "true" ||
  (process.env.NODE_ENV === "production" && process.env.REQUIRE_EMAIL_VERIFICATION !== "false");

const SIGN_IN_PATHS = new Set(["/sign-in/email", "/sign-in/magic-link", "/two-factor/verify-totp", "/two-factor/verify-backup-code"]);
const TWO_FACTOR_CHANGE_PATHS = new Set(["/two-factor/enable", "/two-factor/disable"]);

const emailOf = (body: unknown) => {
  const e = (body as { email?: unknown } | undefined)?.email;
  return typeof e === "string" ? e.trim().toLowerCase().slice(0, 254) : null;
};
const ipOf = (headers: Headers | undefined) => (headers ? ipFromHeaders(headers) : "unknown");

/** Audit failures must never break sign-in. */
async function audit(entry: Parameters<typeof writeAudit>[0]) {
  try {
    await writeAudit(entry);
  } catch (error) {
    console.error("[auth-audit]", error);
  }
}

export const auth = betterAuth({
  appName: "Aitbaar",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  user: {
    additionalFields: {
      // Never settable by clients. New sign-ups are always HOST; ADMIN is created by the setup script.
      role: { type: "string", required: false, defaultValue: "HOST", input: false },
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      enabled: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: emailVerificationRequired,
    // F-06: a password reset signs out every existing session, including a stolen one.
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Aitbaar password",
        text: `Use this link to reset your password. It expires in one hour.\n\n${url}\n\nIf you did not request this, ignore this email.`,
      });
    },
    onPasswordReset: async ({ user }, request) => {
      await audit({
        userId: user.id,
        action: "AUTH_PASSWORD_RESET",
        entityType: "User",
        entityId: user.id,
        metadata: { ip: ipOf(request?.headers) },
      });
    },
  },
  emailVerification: {
    sendOnSignUp: emailVerificationRequired,
    sendOnSignIn: emailVerificationRequired,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your Aitbaar email",
        text: `Confirm your email address to finish creating your Aitbaar account:\n\n${url}\n\nIf you did not sign up, ignore this email.`,
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: false },
  },
  advanced: {
    // Explicit, so CSRF/origin protection never depends on NODE_ENV (Better Auth disables it by default under test).
    disableCSRFCheck: false,
    disableOriginCheck: false,
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    // Same header order as the app's own limiter (Vercel sets these; see ipFromHeaders).
    ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for", "x-real-ip"] },
  },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
  databaseHooks: {
    user: {
      create: {
        // Set signupEmail to the email used at signup
        before: async (user) => {
          return {
            data: {
              ...user,
              signupEmail: user.email,
            },
          };
        },
        // Every new account gets a public organizer profile for when they start hosting.
        after: async (user) => {
          try {
            await ensureOrganizerProfile({ id: user.id, name: user.name });
          } catch (error) {
            // Non-fatal: the profile is created again on the hosting dashboard's first visit.
            console.error("[auth] could not create organizer profile", error);
          }
        },
      },
    },
    session: {
      create: {
        // Runs after the password has been verified, so it cannot be used to probe for accounts.
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { suspendedAt: true } });
          if (user?.suspendedAt) {
            throw new APIError("FORBIDDEN", { message: "This account has been suspended. Contact the platform administrator." });
          }
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Member sign-up is open by default and can be switched off with ALLOW_REGISTRATION=false.
      // It can only ever create HOST-role members; the platform ADMIN is created with `npm run admin:create`.
      if (ctx.path === "/sign-up/email" && process.env.ALLOW_REGISTRATION === "false") {
        throw new APIError("FORBIDDEN", { message: "Registration is disabled." });
      }
      // F-10: Block admin from magic link sign-in (would skip required 2FA since twoFactor plugin only intercepts password paths).
      if (ctx.path === "/magic-link/send-magic-link") {
        const email = emailOf(ctx.body);
        if (email) {
          const user = await db.user.findUnique({ where: { email }, select: { role: true } });
          if (user?.role === "ADMIN") {
            throw new APIError("FORBIDDEN", { message: "The platform admin account cannot use email code sign-in. Use password + two-factor instead." });
          }
        }
      }
      // F-10: failed sign-ins are counted per email across all IPs; past the limit, sign-in waits.
      if (ctx.path === "/sign-in/email") {
        const email = emailOf(ctx.body);
        if (email && !(await peekRateLimit(RATE_LIMITS.loginFailures, sha256(email))).allowed) {
          throw new APIError("TOO_MANY_REQUESTS", { message: "Too many failed sign-in attempts. Try again in 15 minutes or reset your password." });
        }
      }
      if (ctx.path === "/sign-out") {
        const session = await getSessionFromCtx(ctx).catch(() => null);
        if (session) {
          await audit({ userId: session.user.id, action: "AUTH_SIGNED_OUT", entityType: "User", entityId: session.user.id, metadata: { ip: ipOf(ctx.headers) } });
        }
      }
    }),
    // F-12: sign-ins, failures and two-factor changes are recorded in the audit log.
    after: createAuthMiddleware(async (ctx) => {
      const ip = ipOf(ctx.headers);
      if (SIGN_IN_PATHS.has(ctx.path)) {
        const failed = ctx.context.returned instanceof APIError;
        if (failed) {
          const email = emailOf(ctx.body);
          // Hash, not the address: the log must not become a list of guessed emails.
          if (email) await consumeRateLimit(RATE_LIMITS.loginFailures, sha256(email));
          await audit({
            userId: null,
            action: "AUTH_SIGN_IN_FAILED",
            entityType: "User",
            entityId: email ? `email:${sha256(email).slice(0, 16)}` : "unknown",
            metadata: { ip, step: ctx.path === "/sign-in/email" ? "password" : "two-factor" },
          });
          return;
        }
        const session = ctx.context.newSession;
        if (session) {
          await audit({
            userId: session.user.id,
            action: "AUTH_SIGNED_IN",
            entityType: "User",
            entityId: session.user.id,
            metadata: { ip, method: ctx.path === "/sign-in/email" ? "password" : ctx.path === "/sign-in/magic-link" ? "email-code" : "password+two-factor" },
          });
        }
        return;
      }
      if (TWO_FACTOR_CHANGE_PATHS.has(ctx.path) && !(ctx.context.returned instanceof APIError)) {
        const session = ctx.context.session ?? (await getSessionFromCtx(ctx).catch(() => null));
        if (session) {
          await audit({
            userId: session.user.id,
            action: "AUTH_TWO_FACTOR_CHANGED",
            entityType: "User",
            entityId: session.user.id,
            metadata: { ip, change: ctx.path === "/two-factor/enable" ? "enable-started" : "disabled" },
          });
        }
      }
    }),
  },
  plugins: [
    // F-10: TOTP two-factor authentication. Required for the platform admin (see requirePageAdmin).
    twoFactor({ issuer: "Aitbaar" }),
    // Email code sign-in (magic link). Admin is blocked from using it (would skip required 2FA).
    magicLink({
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({
          to: email,
          subject: "Sign in to Aitbaar",
          text: `Use this link to sign in. It expires in 5 minutes.\n\n${url}\n\nIf you did not request this, ignore this email.`,
        });
      },
      expiresIn: 60 * 5, // 5 minutes
    }),
    nextCookies(), // must be last
  ],
});

export type Session = typeof auth.$Infer.Session;
