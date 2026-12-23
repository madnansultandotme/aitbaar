import type { TextField } from "./template-config";

export type MeasureFn = (text: string, fontSize: number) => number;

/** Width of text including letter spacing between glyphs. */
export function textWidth(text: string, size: number, letterSpacing: number, measure: MeasureFn): number {
  const glyphs = Array.from(text).length;
  return measure(text, size) + letterSpacing * Math.max(0, glyphs - 1);
}

/**
 * Resolve the font size for a field. Shared by the PDF renderer and the editor preview.
 *  - autoFit off: the configured size is used as-is.
 *  - autoFit on: start from the configured size (clamped to [min, max]) and shrink until the
 *    text fits the box, never going below the minimum.
 */
export function resolveFontSize(
  text: string,
  field: Pick<
    TextField,
    "fontSize" | "autoFit" | "minFontSize" | "maxFontSize" | "width" | "height" | "letterSpacing"
  >,
  measure: MeasureFn,
): number {
  if (!field.autoFit) return field.fontSize;
  const max = Math.max(field.minFontSize, Math.min(field.fontSize, field.maxFontSize));
  const min = field.minFontSize;
  const fits = (size: number) =>
    textWidth(text, size, field.letterSpacing, measure) <= field.width && size * 1.2 <= field.height;

  if (fits(max)) return max;
  let lo = min;
  let hi = max;
  // Binary search for the largest fitting size (0.25 px resolution).
  while (hi - lo > 0.25) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return fits(lo) ? lo : min;
}

/** Baseline offset from the top of the box for the given vertical alignment. */
export function baselineOffset(
  align: TextField["verticalAlign"],
  boxHeight: number,
  fontSize: number,
): number {
  switch (align) {
    case "top":
      return fontSize * 0.85;
    case "bottom":
      return boxHeight - fontSize * 0.2;
    default:
      return (boxHeight + fontSize * 0.7) / 2;
  }
}

/** Left offset of the text inside the box for the given horizontal alignment. */
export function horizontalOffset(
  align: TextField["horizontalAlign"],
  boxWidth: number,
  width: number,
): number {
  if (align === "left") return 0;
  if (align === "right") return boxWidth - width;
  return (boxWidth - width) / 2;
}
