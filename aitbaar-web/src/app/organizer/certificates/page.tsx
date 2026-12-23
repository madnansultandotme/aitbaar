import { requirePageOrganizer } from "@/lib/auth/authorization";
import { CertificatesList } from "@/features/certificates/certificates-list";

export const metadata = { title: "Certificates" };

export default async function OrganizerCertificatesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; event?: string }>;
}) {
  const user = await requirePageOrganizer();
  return <CertificatesList user={user} basePath="/organizer/certificates" searchParams={await searchParams} />;
}
