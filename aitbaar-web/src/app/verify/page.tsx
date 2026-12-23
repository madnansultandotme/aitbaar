import { redirect } from "next/navigation";
import { PublicShell } from "@/components/public-shell";
import { Button, Card, Field, Input } from "@/components/ui";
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
    <PublicShell>
      <Card className="p-5 sm:p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Verify a certificate</h1>
        <p className="mt-1 mb-6 text-sm text-muted">Enter the certificate ID printed on the certificate, or scan its QR code.</p>
        <form action={lookup} className="space-y-4">
          <Field label="Certificate ID" htmlFor="certificateId" hint="Example: CERT-HKD-2026-000921-7Q4K9M. Enter the full ID." error={invalid ? "Enter a valid certificate ID." : undefined}>
            <Input id="certificateId" name="certificateId" required autoCapitalize="characters" className="min-h-12 font-mono" />
          </Field>
          <Button type="submit" className="min-h-12 w-full">Verify</Button>
        </form>
      </Card>
    </PublicShell>
  );
}
