import { PublicShell } from "@/components/public-shell";
import { Card, Notice } from "@/components/ui";
import { ConfirmRegistration } from "@/features/registration/confirm-registration";
import { getRegistrationIntent } from "@/server/services/registration.service";

export const metadata = { title: "Confirm registration", robots: { index: false } };

export default async function ConfirmRegistrationPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const intent = await getRegistrationIntent(token);
  return (
    <PublicShell header="minimal" footer="minimal">
      <Card className="p-5 sm:p-6">
        {!intent ? (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Link expired</h1>
            <div className="mt-4">
              <Notice tone="warn">This confirmation link is invalid, was already used, or has expired. Register again from the event page.</Notice>
            </div>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold tracking-tight">Confirm your registration</h1>
            <p className="mt-1 mb-6 text-sm text-muted">
              For <span className="font-medium text-ink">{intent.eventName}</span> with{" "}
              <span className="font-medium text-ink break-all">{intent.email}</span>.
            </p>
            <ConfirmRegistration token={token} />
          </>
        )}
      </Card>
    </PublicShell>
  );
}
