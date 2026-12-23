import { S3StorageProvider } from "./s3";
import type { StorageProvider } from "./provider";

export { StorageKeys } from "./provider";
export type { StorageProvider } from "./provider";

let instance: StorageProvider | null = null;
let override: StorageProvider | null = null;

/** Tests inject an in-memory provider. */
export function setStorageProvider(provider: StorageProvider | null) {
  override = provider;
}

export function getStorage(): StorageProvider {
  if (override) return override;
  if (instance) return instance;
  // STORAGE_* (R2 or any S3-compatible service) takes precedence. Otherwise use the AWS-standard
  // variables that Neon Object Storage injects (`neon deploy` / `neon env pull`).
  const env = process.env;
  const endpoint = env.STORAGE_ENDPOINT || env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = env.STORAGE_ACCESS_KEY || env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = env.STORAGE_SECRET_KEY || env.AWS_SECRET_ACCESS_KEY;
  const bucket = env.STORAGE_BUCKET || (env.AWS_ENDPOINT_URL_S3 ? "uploads" : undefined);
  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Object storage is not configured (set STORAGE_* or the Neon AWS_* variables).");
  }
  instance = new S3StorageProvider({
    endpoint,
    region: env.STORAGE_REGION || env.AWS_REGION || "auto",
    accessKeyId,
    secretAccessKey,
    bucket,
    publicUrl: env.STORAGE_PUBLIC_URL || undefined,
  });
  return instance;
}
