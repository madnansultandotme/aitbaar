/** Profile photos are stored under this object-storage prefix and served by the public /avatars route. */
export const AVATAR_KEY_PREFIX = "avatars/";
export const AVATAR_PATH_PREFIX = "/avatars/";

/**
 * File names the app itself generates: a random token plus extension, so the URL reveals nothing about the
 * user and cannot be guessed from another photo. Anything else is refused.
 */
export const AVATAR_FILE_PATTERN = /^[A-Za-z0-9]{24}\.(png|jpg)$/;

export function avatarKey(file: string): string {
  return `${AVATAR_KEY_PREFIX}${file}`;
}

export function avatarPath(file: string): string {
  return `${AVATAR_PATH_PREFIX}${file}`;
}

/** The storage file name behind a user.image value, or null when it is not one of our photos. */
export function avatarFileFromUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(AVATAR_PATH_PREFIX)) return null;
  const file = url.slice(AVATAR_PATH_PREFIX.length);
  return AVATAR_FILE_PATTERN.test(file) ? file : null;
}

/**
 * Only photos the app uploaded are ever shown. user.image can only be set by the upload action
 * (the client endpoint refuses it), but this keeps an outside URL from rendering if one ever got in.
 */
export function safeAvatarUrl(url: string | null | undefined): string | null {
  const file = avatarFileFromUrl(url);
  return file ? avatarPath(file) : null;
}

/** Up to two initials for the fallback circle. */
export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "";
  return (first + last).toUpperCase();
}
