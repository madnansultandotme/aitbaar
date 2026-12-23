import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { loadFont } from "./fonts";
import { baselineOffset, horizontalOffset, resolveFontSize, textWidth } from "./fit";
import { qrPngBuffer } from "@/lib/qr";
import type { FieldType, TemplateConfig, TextField } from "./template-config";

export type CertificateValues = Partial<Record<FieldType, string>>;

export interface RenderInput {
  background: { bytes: Uint8Array; mimeType: string };
  width: number;
  height: number;
  config: TemplateConfig;
  values: CertificateValues;
  /** Absolute verification URL encoded into the QR code (when enabled). */
  verificationUrl?: string;
}

/** Longest page side in PDF points (A4 landscape ≈ 842). Pixel geometry is scaled to this. */
const PAGE_LONG_SIDE = 842;

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function formatEventDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

/** Remove characters the bundled (Latin) font cannot render rather than failing generation. */
function printable(font: PDFFont, text: string): string {
  const supported = new Set(font.getCharacterSet());
  return Array.from(text)
    .filter((ch) => supported.has(ch.codePointAt(0)!) || ch === " ")
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export async function renderCertificatePdf(input: RenderInput): Promise<Uint8Array> {
  const { width, height, config } = input;
  const scale = PAGE_LONG_SIDE / Math.max(width, height);
  const pageW = width * scale;
  const pageH = height * scale;

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle("Certificate");
  pdf.setProducer("Aitbaar by Zeppelin Labs");
  const page = pdf.addPage([pageW, pageH]);

  let bg: PDFImage;
  if (input.background.mimeType === "image/png") bg = await pdf.embedPng(input.background.bytes);
  else bg = await pdf.embedJpg(input.background.bytes);
  page.drawImage(bg, { x: 0, y: 0, width: pageW, height: pageH });

  const fontCache = new Map<string, PDFFont>();
  async function fontFor(field: TextField) {
    const key = `${field.fontFamily}|${field.fontWeight >= 600 ? 700 : 400}|${field.fontStyle}`;
    let font = fontCache.get(key);
    if (!font) {
      const bytes = await loadFont(field.fontFamily, field.fontWeight, field.fontStyle);
      font = await pdf.embedFont(bytes, { subset: true });
      fontCache.set(key, font);
    }
    return font;
  }

  for (const field of config.fields) {
    const raw = input.values[field.type];
    if (!raw) continue;
    const font = await fontFor(field);
    const text = printable(font, raw);
    if (!text) continue;

    // Work in original-image pixels, then scale to points.
    const measure = (t: string, size: number) => font.widthOfTextAtSize(t, size);
    const size = resolveFontSize(text, field, measure);
    const w = textWidth(text, size, field.letterSpacing, measure);
    const left = field.x + horizontalOffset(field.horizontalAlign, field.width, w);
    const baselineTop = field.y + baselineOffset(field.verticalAlign, field.height, size);
    const color = hexToRgb(field.color);
    const y = pageH - baselineTop * scale;

    if (field.letterSpacing === 0) {
      page.drawText(text, { x: left * scale, y, size: size * scale, font, color });
    } else {
      let cursor = left;
      for (const ch of Array.from(text)) {
        page.drawText(ch, { x: cursor * scale, y, size: size * scale, font, color });
        cursor += measure(ch, size) + field.letterSpacing;
      }
    }
  }

  if (config.qr.enabled && input.verificationUrl) {
    const qr = await pdf.embedPng(await qrPngBuffer(input.verificationUrl, 400));
    const s = config.qr.size * scale;
    page.drawRectangle({
      x: config.qr.x * scale - 2,
      y: pageH - (config.qr.y + config.qr.size) * scale - 2,
      width: s + 4,
      height: s + 4,
      color: rgb(1, 1, 1),
    });
    page.drawImage(qr, { x: config.qr.x * scale, y: pageH - (config.qr.y + config.qr.size) * scale, width: s, height: s });
  }

  return pdf.save();
}
