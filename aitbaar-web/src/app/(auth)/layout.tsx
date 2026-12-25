import { ShieldCheck } from "lucide-react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="aitbaar-auth-wash flex min-h-screen flex-col">
      <SiteHeader variant="minimal" action={{ href: "/", label: "Back to home" }} />
      <main id="main-content" className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:py-14">
        <div className="aitbaar-card-shadow-lg w-full max-w-md rounded-2xl border border-line bg-white p-6 sm:p-8">
          {children}
        </div>
        <p className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <ShieldCheck className="size-3.5 text-brand" aria-hidden />
          Secured with session cookies, rate limiting, and optional 2FA
        </p>
      </main>
      <SiteFooter variant="minimal" />
    </div>
  );
}
