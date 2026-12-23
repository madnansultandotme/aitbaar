import QRCode from "qrcode";

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export const attendanceUrl = (token: string) => `${getAppUrl()}/attendance/${token}`;
export const organizerPath = (slug: string) => `/o/${encodeURIComponent(slug)}`;
export const eventPublicPath = (organizerSlug: string, eventSlug: string) =>
  `/o/${encodeURIComponent(organizerSlug)}/${encodeURIComponent(eventSlug)}`;
export const organizerUrl = (slug: string) => `${getAppUrl()}${organizerPath(slug)}`;
export const eventPublicUrl = (organizerSlug: string, eventSlug: string) =>
  `${getAppUrl()}${eventPublicPath(organizerSlug, eventSlug)}`;
export const verificationUrl = (certificateId: string) =>
  `${getAppUrl()}/verify/${encodeURIComponent(certificateId)}`;

export async function qrPngBuffer(text: string, size = 512): Promise<Buffer> {
  return QRCode.toBuffer(text, { type: "png", width: size, margin: 1, errorCorrectionLevel: "M" });
}

export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}
