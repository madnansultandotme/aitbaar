import { redirect } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { Button, Card, Field, Input } from "@/components/ui";
import { StatusIndicator, VerificationSeal } from "@/components/visual";
import { isCertificateIdFormat } from "@/lib/certificates/id";

export const metadata = { title: "Verify a certificate" };

async function lookup(formData: FormData) {
  "use server";
  const id = String(formData.get("certificateId") ?? "").trim().toUpperCase();
  redirect(isCertificateIdFormat(id) ? `/verify/${encodeURIComponent(id)}` : "/verify?invalid=1");
}

export default async function VerifyIndexPage({ searchParams }: { searchParams: Promise<{ invalid?: string }> }) {
  const { invalid } = await searchParams;
  return (
    <PublicShell width="max-w-lg">
      <Card className="p-6 sm:p-8 aitbaar-card-shadow-lg">
        <div className="mb-5 flex items-center gap-4">
          <VerificationSeal state="verified" size="md" />
          <div>
            <StatusIndicator tone="verified" label="Public ledger" />
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">Verify a certificate</h1>
          </div>
        </div>
        <p className="mb-6 text-sm leading-6 text-muted">
          Enter the certificate ID printed on the credential, or scan its QR code to confirm authenticity directly against Aitbaar’s issued records.
        </p>
        <form action={lookup} className="space-y-4">
          <Field
            label="Certificate ID"
            htmlFor="certificateId"
            hint="Example: CERT-HKD-2026-000921-7Q4K9M. Enter the full ID."
            error={invalid ? "Enter a valid certificate ID." : undefined}
          >
            <Input
              id="certificateId"
              name="certificateId"
              required
              autoCapitalize="characters"
              placeholder="CERT-CODE-YYYY-000001-XXXXXX"
              className="min-h-12 font-mono tracking-wide"
            />
          </Field>
          <Button type="submit" className="min-h-12 w-full text-base">
            Verify certificate
          </Button>
        </form>
        <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted">
          Verification is free and requires no account. Each valid certificate reflects attendance confirmed by its issuing organizer.
        </p>
      </Card>
    </PublicShell>
  );
}
