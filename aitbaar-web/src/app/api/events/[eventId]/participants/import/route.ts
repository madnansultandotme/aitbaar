import { requireHost } from "@/lib/auth/authorization";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { importParticipants, previewParticipantImport } from "@/server/services/participant.service";

/** multipart/form-data with a `file` field. Add `?preview=1` to validate without writing. */
export async function POST(req: Request, ctx: { params: Promise<{ eventId: string }> }) {
  try {
    assertSameOrigin(req);
    const { eventId } = await ctx.params;
    const user = await requireHost();
    const file = (await req.formData()).get("file");
    if (!(file instanceof File) || file.size === 0 || !file.name.toLowerCase().endsWith(".csv")) {
      throw new AppError("INVALID_INPUT", "Upload a .csv file.");
    }
    if (file.size > 2 * 1024 * 1024) throw new AppError("INVALID_INPUT", "The CSV file is too large (maximum 2 MB).");
    const text = await file.text();
    if (new URL(req.url).searchParams.get("preview") === "1") {
      return Response.json(await previewParticipantImport(user, eventId, text));
    }
    return Response.json(await importParticipants(user, eventId, text));
  } catch (error) {
    return toErrorResponse(error);
  }
}
