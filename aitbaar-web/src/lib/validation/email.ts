import { z } from "zod";

/** Trim and lower-case an email for storage and comparison. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function isValidEmail(email: string): boolean {
  const e = normalizeEmail(email);
  return e.length <= 254 && EMAIL_PATTERN.test(e);
}

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .transform(normalizeEmail)
  .refine(isValidEmail, "Enter a valid email address");
