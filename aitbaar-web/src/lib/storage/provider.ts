export interface StorageProvider {
  upload(key: string, body: Uint8Array, contentType: string): Promise<void>;
  /** Public URL when the bucket is public, otherwise an application proxy URL. */
  getUrl(key: string): string;
  /** Read an object fully into memory. Returns null if it does not exist. */
  get(key: string): Promise<{ body: Uint8Array; contentType: string } | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}

export const StorageKeys = {
  template: (id: string, ext: string) => `certificate-templates/${id}.${ext}`,
  certificate: (eventId: string, certificateId: string) => `certificates/${eventId}/${certificateId}.pdf`,
} as const;
