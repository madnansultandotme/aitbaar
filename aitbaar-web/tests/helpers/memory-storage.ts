import type { StorageProvider } from "@/lib/storage";

/** In-memory object storage for tests, so no real bucket is touched. */
export class MemoryStorage implements StorageProvider {
  files = new Map<string, { body: Uint8Array; contentType: string }>();

  async upload(key: string, body: Uint8Array, contentType: string) {
    this.files.set(key, { body, contentType });
  }
  getUrl(key: string) {
    return `/api/files/${key}`;
  }
  async get(key: string) {
    return this.files.get(key) ?? null;
  }
  async delete(key: string) {
    this.files.delete(key);
  }
  async exists(key: string) {
    return this.files.has(key);
  }
}
