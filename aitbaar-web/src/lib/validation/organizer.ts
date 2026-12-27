import { z } from "zod";
import { slugify } from "./event";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters`)
    .optional()
    .transform((v) => (v ? v : null));

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Normalises a website to an absolute http(s) URL. Anything else (javascript:, data:, mailto:, …)
 * is rejected, because this value is rendered as a public link.
 */
export function normalizeWebsite(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") || url.username || url.password) return null;
  return url.toString();
}

export const organizerProfileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter a name of at least 2 characters").max(80, "Use at most 80 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "The address needs at least 3 characters")
    .max(40, "The address can have at most 40 characters")
    .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens"),
  bio: optionalText(600),
  website: z
    .string()
    .trim()
    .max(200, "Use at most 200 characters")
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const normalized = normalizeWebsite(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Enter a valid website address (https://…)" });
        return z.NEVER;
      }
      return normalized;
    }),
  location: optionalText(100),
  jobTitle: optionalText(120),
  secondaryRole: optionalText(120),
});

export type OrganizerProfileInput = z.infer<typeof organizerProfileSchema>;

/** A starting address derived from the organizer's name. Always valid against SLUG_PATTERN and 3–40 characters. */
export function deriveOrganizerSlug(name: string): string {
  const base = slugify(name).slice(0, 40).replace(/-+$/g, "");
  return base.length >= 3 && SLUG_PATTERN.test(base) ? base : "organizer";
}
