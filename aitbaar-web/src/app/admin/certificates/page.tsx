import { requirePageAdmin } from "@/lib/auth/authorization";
import { CertificatesList } from "@/features/certificates/certificates-list";

export const metadata = { title: "All certificates" };

export default async function AdminCertificatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; event?: string }>;
}) {
  const admin = await requirePageAdmin();
  return <CertificatesList user={admin} basePath="/admin/certificates" searchParams={await searchParams} />;
}
