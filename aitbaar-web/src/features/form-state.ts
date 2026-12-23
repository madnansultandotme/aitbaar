import { AppError, GENERIC_ERROR_MESSAGE } from "@/lib/errors";

export interface FormState {
  ok?: boolean;
  error?: string;
  message?: string;
  data?: unknown;
}

/** Wrap an action body: converts thrown errors to user-safe form state, lets Next redirects pass. */
export async function formAction(fn: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: error.message };
    const digest = (error as { digest?: unknown } | null)?.digest;
    if (typeof digest === "string" && /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)/.test(digest)) throw error;
    console.error("[action-error]", error);
    return { ok: false, error: GENERIC_ERROR_MESSAGE };
  }
}

export function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}
