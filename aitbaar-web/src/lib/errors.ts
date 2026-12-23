export type ErrorCode =
  | "INVALID_INPUT"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_TRANSITION"
  | "ATTENDANCE_INVALID_LINK"
  | "ATTENDANCE_CLOSED"
  | "ATTENDANCE_CODE_EXPIRED"
  | "NOT_REGISTERED"
  | "ALREADY_CHECKED_IN"
  | "NOT_ELIGIBLE"
  | "CERTIFICATE_NOT_FOUND"
  | "CERTIFICATE_REVOKED"
  | "RATE_LIMITED"
  | "IDENTITY_NOT_VERIFIED"
  | "REGISTRATION_CLOSED"
  | "REGISTRATION_FULL"
  | "ALREADY_REGISTERED"
  | "INTERNAL";

const STATUS: Record<ErrorCode, number> = {
  INVALID_INPUT: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_TRANSITION: 409,
  ATTENDANCE_INVALID_LINK: 404,
  ATTENDANCE_CLOSED: 403,
  ATTENDANCE_CODE_EXPIRED: 403,
  NOT_REGISTERED: 404,
  ALREADY_CHECKED_IN: 409,
  NOT_ELIGIBLE: 403,
  CERTIFICATE_NOT_FOUND: 404,
  CERTIFICATE_REVOKED: 410,
  RATE_LIMITED: 429,
  IDENTITY_NOT_VERIFIED: 401,
  REGISTRATION_CLOSED: 403,
  REGISTRATION_FULL: 409,
  ALREADY_REGISTERED: 409,
  INTERNAL: 500,
};

/** An error whose message is safe to show to end users. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS[code];
  }
}

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

/** Convert any thrown value into a user-safe message. Unknown errors are logged, never shown. */
export function toUserMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  console.error("[unexpected-error]", error);
  return GENERIC_ERROR_MESSAGE;
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    const headers: HeadersInit = {};
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers },
    );
  }
  console.error("[unexpected-error]", error);
  return Response.json(
    { error: { code: "INTERNAL", message: GENERIC_ERROR_MESSAGE } },
    { status: 500 },
  );
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; code?: ErrorCode; fieldErrors?: Record<string, string[]> };

export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: error.message, code: error.code };
    // Next.js control-flow errors (redirect/notFound) must propagate.
    if (isNextControlFlow(error)) throw error;
    console.error("[unexpected-error]", error);
    return { ok: false, error: GENERIC_ERROR_MESSAGE, code: "INTERNAL" };
  }
}

function isNextControlFlow(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)/.test(digest);
}
