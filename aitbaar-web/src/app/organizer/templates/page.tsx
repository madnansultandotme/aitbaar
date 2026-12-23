import Link from "next/link";
import { requirePageUser } from "@/lib/auth/authorization";
import { listTemplates } from "@/server/services/template.service";
import { ButtonLink, Card, EmptyState, formatDate, PageHeader } from "@/components/ui";

export const metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const user = await requirePageUser();
  const templates = await listTemplates(user);
  return (
    <>
      <PageHeader
        title="Certificate templates"
        description="Reusable backgrounds with positioned text fields. A template can be used by any number of events."
        actions={<ButtonLink href="/organizer/templates/new">New template</ButtonLink>}
      />
      {templates.length === 0 ? (
        <EmptyState
          title="No templates yet"
          description="Upload a certificate background and place the participant name where it should appear."
          action={<ButtonLink href="/organizer/templates/new">Create a template</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <li key={t.id}>
              <Card className="overflow-hidden">
                <Link href={`/organizer/templates/${t.id}`} className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.imageUrl} alt="" className="aspect-[4/3] w-full border-b border-line bg-surface object-cover" />
                  <div className="p-4">
                    <p className="font-semibold text-brand underline">{t.name}</p>
                    <p className="mt-1 text-xs text-muted">
                      {t.width} × {t.height} px · {t._count.events} event{t._count.events === 1 ? "" : "s"} · {formatDate(t.createdAt)}
                    </p>
                  </div>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
