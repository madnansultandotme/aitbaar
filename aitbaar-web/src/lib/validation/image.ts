import { imageSize } from "image-size";
import { AppError } from "@/lib/errors";

export const MAX_TEMPLATE_BYTES = 4 * 1024 * 1024; // stays under the 4.5 MB serverless request limit
export const MIN_DIMENSION = 600;
export const MAX_DIMENSION = 6000;

export interface ValidatedImage {
  bytes: Uint8Array;
  mimeType: "image/png" | "image/jpeg";
  extension: "png" | "jpg";
  width: number;
  height: number;
}

function sniff(bytes: Uint8Array): "image/png" | "image/jpeg" | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  return null;
}

/** Validates declared MIME, extension, real content (magic bytes), size and dimensions. */
export function validateTemplateImage(file: { name: string; type: string; bytes: Uint8Array }): ValidatedImage {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["png", "jpg", "jpeg"].includes(ext) || !["image/png", "image/jpeg"].includes(file.type)) {
    throw new AppError("INVALID_INPUT", "Upload a PNG or JPG image.");
  }
  if (file.bytes.length === 0) throw new AppError("INVALID_INPUT", "The file is empty.");
  if (file.bytes.length > MAX_TEMPLATE_BYTES) {
    throw new AppError("INVALID_INPUT", "The image is too large (maximum 4 MB).");
  }
  const real = sniff(file.bytes);
  if (!real) throw new AppError("INVALID_INPUT", "The file is not a valid PNG or JPG image.");

  let width: number | undefined;
  let height: number | undefined;
  try {
    const dims = imageSize(file.bytes);
    width = dims.width;
    height = dims.height;
  } catch {
    throw new AppError("INVALID_INPUT", "The image could not be read.");
  }
  if (!width || !height) throw new AppError("INVALID_INPUT", "The image could not be read.");
  if (width < MIN_DIMENSION || height < MIN_DIMENSION) {
    throw new AppError("INVALID_INPUT", `The image is too small (minimum ${MIN_DIMENSION}px on each side).`);
  }
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new AppError("INVALID_INPUT", `The image is too large (maximum ${MAX_DIMENSION}px on each side).`);
  }
  return {
    bytes: file.bytes,
    mimeType: real,
    extension: real === "image/png" ? "png" : "jpg",
    width,
    height,
  };
}
