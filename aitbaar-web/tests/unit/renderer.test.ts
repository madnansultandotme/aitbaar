import { describe, expect, it } from "vitest";
import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { renderCertificatePdf } from "@/lib/certificates/renderer";
import { loadFont } from "@/lib/certificates/fonts";
import {
  defaultTemplateConfig,
  FONT_FAMILIES,
  PREVIEW_NAMES,
  type TemplateConfig,
} from "@/lib/certificates/template-config";
import { makePng } from "../helpers/png";

const W = 1600;
const H = 1131;
const background = { bytes: makePng(W, H), mimeType: "image/png" };

async function render(config: TemplateConfig, name: string, verificationUrl?: string) {
  return renderCertificatePdf({
    background,
    width: W,
    height: H,
    config,
    values: { participantName: name },
    verificationUrl,
  });
}

/** Decoded page content stream of the first page. */
async function contentOf(pdf: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(pdf);
  const contents = doc.getPage(0).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
  return streams
    .map((s) => Buffer.from(decodePDFRawStream(s as PDFRawStream).decode()).toString("latin1"))
    .join("\n");
}

const fontSizes = (content: string) => [...content.matchAll(/\s([\d.]+)\s+Tf/g)].map((m) => Number(m[1]));
const count = (content: string, op: RegExp) => (content.match(op) ?? []).length;

describe("bundled fonts", () => {
  it("embed correctly and contain Latin glyphs for every family, weight and style", async () => {
    for (const family of FONT_FAMILIES) {
      for (const weight of [400, 700]) {
        for (const style of ["normal", "italic"] as const) {
          const doc = await PDFDocument.create();
          doc.registerFontkit(fontkit);
          const font = await doc.embedFont(await loadFont(family, weight, style), { subset: true });
          const set = new Set(font.getCharacterSet());
          expect(set.has("A".codePointAt(0)!), `${family} ${weight} ${style}`).toBe(true);
          expect(set.has("z".codePointAt(0)!), `${family} ${weight} ${style}`).toBe(true);
          expect(font.widthOfTextAtSize("Muhammad Adnan Sultan", 40)).toBeGreaterThan(100);
        }
      }
    }
  });
});

describe("certificate PDF rendering", () => {
  it("really draws the participant name (not a blank page)", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    const content = await contentOf(await render(config, "Ali Khan"));
    expect(count(content, /\bTj\b/g)).toBe(1);
    expect(count(content, /\bDo\b/g)).toBe(1); // background only
  });

  it("keeps the page at the template's aspect ratio", async () => {
    const config = defaultTemplateConfig(W, H);
    const doc = await PDFDocument.load(await render(config, "Ali Khan"));
    const { width, height } = doc.getPage(0).getSize();
    expect(width / height).toBeCloseTo(W / H, 3);
  });

  it("adds the verification QR code only when enabled and a URL is given", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = true;
    const withQr = await contentOf(await render(config, "Ali Khan", "https://example.test/verify/CERT-HKD-2026-000001"));
    expect(count(withQr, /\bDo\b/g)).toBe(2);
    const noUrl = await contentOf(await render(config, "Ali Khan"));
    expect(count(noUrl, /\bDo\b/g)).toBe(1);
    config.qr.enabled = false;
    const disabled = await contentOf(await render(config, "Ali Khan", "https://example.test/verify/X"));
    expect(count(disabled, /\bDo\b/g)).toBe(1);
  });

  it("auto-fits: longer names get smaller fonts, never below the minimum", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    const f = config.fields[0];
    f.autoFit = true;
    f.fontSize = f.maxFontSize;
    const [short] = fontSizes(await contentOf(await render(config, "Ali Khan")));
    const [long] = fontSizes(await contentOf(await render(config, "Abdul Rehman Bin Muhammad Al Fulan Ibn Abdullah Al Sultan")));
    expect(short).toBeGreaterThan(long);
    const [extreme] = fontSizes(await contentOf(await render(config, "X".repeat(300))));
    const scale = 842 / Math.max(W, H);
    expect(extreme).toBeCloseTo(f.minFontSize * scale, 1);
  });

  it("uses the configured size when auto-fit is off", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    config.fields[0].autoFit = false;
    config.fields[0].fontSize = 50;
    const [size] = fontSizes(await contentOf(await render(config, "Ali Khan")));
    expect(size).toBeCloseTo(50 * (842 / Math.max(W, H)), 1);
  });

  it("draws letter-spaced text one glyph at a time", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    config.fields[0].letterSpacing = 4;
    const content = await contentOf(await render(config, "Ali Khan"));
    expect(count(content, /\bTj\b/g)).toBe("Ali Khan".length);
  });

  it("renders every preview name in every font family without error", async () => {
    for (const family of FONT_FAMILIES) {
      const config = defaultTemplateConfig(W, H);
      config.fields[0].fontFamily = family;
      config.fields[0].fontStyle = "italic";
      for (const name of PREVIEW_NAMES) {
        const pdf = await render(config, name, "https://example.test/verify/CERT-HKD-2026-000001");
        expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
        expect(count(await contentOf(pdf), /\bTj\b/g)).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("drops characters the bundled fonts cannot draw instead of failing", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    const content = await contentOf(await render(config, "Ali \u{1F600} Khan"));
    expect(count(content, /\bTj\b/g)).toBe(1);
  });

  it("draws nothing for a value that is entirely unsupported", async () => {
    const config = defaultTemplateConfig(W, H);
    config.qr.enabled = false;
    const content = await contentOf(await render(config, "\u0645\u062D\u0645\u062F"));
    expect(count(content, /\bTj\b/g)).toBe(0);
  });
});
