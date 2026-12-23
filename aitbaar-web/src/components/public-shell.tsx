import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

/** Page frame for participant-facing pages (check-in, certificate portal, verification, errors). */
export function PublicShell({
  children,
  width = "max-w-md",
  header = "full",
  footer = "compact",
}: {
  children: React.ReactNode;
  width?: string;
  header?: "full" | "minimal";
  footer?: "compact" | "minimal";
}) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader variant={header} />
      <main id="main-content" className={`mx-auto w-full flex-1 px-4 py-8 sm:py-12 ${width}`}>{children}</main>
      <SiteFooter variant={footer} />
    </div>
  );
}
