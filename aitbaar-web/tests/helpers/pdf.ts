import { PDFArray, PDFDocument, PDFRawStream, decodePDFRawStream } from "pdf-lib";

/** Decoded content stream of the first page of a PDF. */
export async function pageContent(pdf: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(pdf);
  const contents = doc.getPage(0).node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map((r) => doc.context.lookup(r)) : [contents];
  return streams.map((s) => Buffer.from(decodePDFRawStream(s as PDFRawStream).decode()).toString("latin1")).join("\n");
}

/** Number of text-drawing operations on the first page: one per field that actually rendered text. */
export async function textDrawCount(pdf: Uint8Array): Promise<number> {
  return (((await pageContent(pdf)).match(/\bTj\b/g) ?? []) as string[]).length;
}
