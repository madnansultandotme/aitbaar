import { PublicShell } from "@/components/public-shell";
import { NotFoundView } from "@/components/error-views";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <PublicShell>
      <NotFoundView homeHref="/" homeLabel="Go to home" extra={{ href: "/verify", label: "Verify a certificate" }} />
    </PublicShell>
  );
}
