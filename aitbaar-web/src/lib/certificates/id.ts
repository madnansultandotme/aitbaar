/**
 * CERT-{code}-{year}-{sequence}-{check}. The check part is random, so knowing one certificate ID does not
 * let anyone list the others by counting. IDs issued before the check part existed have none and still verify.
 */
export const CERTIFICATE_ID_PATTERN = /^CERT-[A-Z0-9]{2,6}-\d{4}-\d{6,}(-[A-Z0-9]{6})?$/;

export const CERTIFICATE_CHECK_LENGTH = 6;

export function formatCertificateId(code: string, year: number, sequence: number, check?: string): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("Invalid certificate sequence");
  if (check !== undefined && !new RegExp(`^[A-Z0-9]{${CERTIFICATE_CHECK_LENGTH}}$`).test(check)) {
    throw new Error("Invalid certificate check code");
  }
  const base = `CERT-${code.toUpperCase()}-${year}-${String(sequence).padStart(6, "0")}`;
  return check ? `${base}-${check}` : base;
}

export function isCertificateIdFormat(value: string): boolean {
  return CERTIFICATE_ID_PATTERN.test(value);
}
