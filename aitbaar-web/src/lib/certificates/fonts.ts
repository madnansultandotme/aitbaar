import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FontFamily } from "./template-config";

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");
const cache = new Map<string, Promise<Uint8Array>>();

/** Bundled fonts only provide Regular (400) and Bold (700); weights map to the nearest. */
export function fontFileName(family: FontFamily, weight: number, style: "normal" | "italic"): string {
  const w = weight >= 600 ? 700 : 400;
  return `${family.toLowerCase()}-latin-${w}-${style}.woff`;
}

export function loadFont(family: FontFamily, weight: number, style: "normal" | "italic"): Promise<Uint8Array> {
  const file = fontFileName(family, weight, style);
  let entry = cache.get(file);
  if (!entry) {
    entry = readFile(path.join(FONT_DIR, file)).then((b) => new Uint8Array(b));
    cache.set(file, entry);
  }
  return entry;
}
