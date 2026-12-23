import { requirePageUser } from "@/lib/auth/authorization";
import { BackLink, PageHeader } from "@/components/ui";
import { TemplateEditor } from "@/features/templates/template-editor";
import { createTemplateAction } from "@/features/templates/actions";

export const metadata = { title: "New template" };

export default async function NewTemplatePage() {
  await requirePageUser();
  return (
    <>
      <BackLink href="/organizer/templates">All templates</BackLink>
      <PageHeader title="New template" description="Upload a background, then position and style the text fields." />
      <TemplateEditor mode="create" action={createTemplateAction} />
    </>
  );
}
