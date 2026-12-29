import { PublicShell } from "@/components/public-shell";

export default function VerifyCertificateLoading() {
  return (
    <PublicShell>
      <div aria-busy="true" aria-label="Verifying certificate" className="mx-auto max-w-2xl">
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <div className="flex flex-col items-center gap-4 border-b border-line/70 p-8 text-center">
            <div className="aitbaar-shimmer size-16 rounded-full" />
            <div className="aitbaar-shimmer h-7 w-56 rounded-lg" />
            <div className="aitbaar-shimmer h-4 w-72 max-w-full rounded" />
          </div>
          <div className="grid gap-4 p-6 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-1.5">
                <div className="aitbaar-shimmer h-3 w-20 rounded" />
                <div className="aitbaar-shimmer h-5 w-40 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PublicShell>
  );
}
