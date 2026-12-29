import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { requirePageUser } from "@/lib/auth/authorization";
import { listTemplates } from "@/server/services/template.service";
import { Badge, ButtonLink, formatDate, PageHeader } from "@/components/ui";
import { EmptyStateIllustration } from "@/components/visual";

export const metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const user = await requirePageUser();
  const templates = await listTemplates(user);
  return (
    <>
      <PageHeader
        eyebrow="Organizer workspace"
        title="Certificate templates"
        description="Reusable backgrounds with positioned text fields. A template can be used by any number of events."
        actions={
          <ButtonLink href="/organizer/templates/new">
            <Plus className="size-4" aria-hidden /> New template
          </ButtonLink>
        }
      />
      {templates.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white/80 px-6 py-12 text-center">
          <EmptyStateIllustration variant="certificates" className="mb-3" />
          <p className="text-base font-semibold text-ink">No templates yet</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
            Upload a certificate background and place the participant name where it should appear.
          </p>
          <div className="mt-5 flex justify-center">
            <ButtonLink href="/organizer/templates/new">
              <Plus className="size-4" aria-hidden /> Create a template
            </ButtonLink>
          </div>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id}>
              <Link
                href={`/organizer/templates/${t.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-[border-color,box-shadow] duration-150 hover:border-brand/40 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <div className="overflow-hidden border-b border-line bg-surface">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={t.imageUrl}
                    alt={`${t.name} certificate background`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-ink underline decoration-line underline-offset-4 transition-colors group-hover:text-brand group-hover:decoration-brand">{t.name}</p>
                    <ArrowUpRight
                      className="mt-0.5 size-4 shrink-0 text-brand/70 transition-colors duration-150 group-hover:text-brand"
                      aria-hidden
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <Badge tone={t._count.events > 0 ? "brand" : "neutral"}>
                      {t._count.events} event{t._count.events === 1 ? "" : "s"}
                    </Badge>
                    <span className="tabular-nums">
                      {t.width} × {t.height} px · {formatDate(t.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
