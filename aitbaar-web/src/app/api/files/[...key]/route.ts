import { getCurrentUser } from "@/lib/auth/authorization";
import { canManageTemplate } from "@/lib/auth/access";
import { db } from "@/lib/db/client";
import { getStorage } from "@/lib/storage";

/**
 * Serves certificate template backgrounds to the organizer who owns the template (and the platform admin).
 * Backgrounds can carry an organizer's branding and are only needed in the template editor; certificates
 * are rendered on the server straight from storage, and certificate PDFs have their own gated route.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const notFound = () => new Response("Not found", { status: 404 });
  const { key } = await ctx.params;
  const objectKey = key.join("/");
  if (!/^certificate-templates\/[A-Za-z0-9._-]+$/.test(objectKey)) return notFound();

  const user = await getCurrentUser();
  if (!user) return notFound();
  const template = await db.certificateTemplate.findFirst({ where: { imageKey: objectKey }, select: { createdById: true } });
  if (!template || !canManageTemplate(user, template)) return notFound();

  const file = await getStorage().get(objectKey);
  if (!file) return notFound();
  return new Response(Buffer.from(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
