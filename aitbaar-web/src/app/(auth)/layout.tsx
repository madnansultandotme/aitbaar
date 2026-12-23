import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader variant="minimal" action={{ href: "/", label: "Back to home" }} />
      <main id="main-content" className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-lg border border-line bg-white p-6">{children}</div>
      </main>
      <SiteFooter variant="minimal" />
    </div>
  );
}
