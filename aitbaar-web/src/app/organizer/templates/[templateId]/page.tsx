import { notFound } from "next/navigation";
import { requirePageUser } from "@/lib/auth/authorization";
import { AppError } from "@/lib/errors";
import { getCertificateTemplate } from "@/server/services/template.service";
import { templateConfigSchema } from "@/lib/certificates/template-config";
import { BackLink, PageHeader } from "@/components/ui";
import { TemplateEditor } from "@/features/templates/template-editor";
import { updateTemplateAction } from "@/features/templates/actions";

export const metadata = { title: "Edit template" };

export default async function EditTemplatePage({ params }: { params: Promise<{ templateId: string }> }) {
  const { templateId } = await params;
  const user = await requirePageUser();
  const template = await getCertificateTemplate(user, templateId).catch((e) => {
    if (e instanceof AppError) return null;
    throw e;
  });
  if (!template) notFound();
  const config = templateConfigSchema.parse(template.configuration);
  return (
    <>
      <BackLink href="/organizer/templates">All templates</BackLink>
      <PageHeader title={template.name} description="Changes apply to certificates generated after you save. Issued certificates are not altered." />
      <TemplateEditor
        mode="edit"
        action={updateTemplateAction.bind(null, templateId)}
        initial={{
          name: template.name,
          description: template.description ?? "",
          imageUrl: template.imageUrl,
          width: template.width,
          height: template.height,
          configuration: config,
        }}
      />
    </>
  );
}
