import { requireHost } from "@/lib/auth/authorization";
import { AppError, toErrorResponse } from "@/lib/errors";
import { assertSameOrigin } from "@/lib/security/csrf";
import { batchOfflineAttendance, type OfflineAttendanceMutationInput } from "@/server/services/attendance.service";

type Ctx = { params: Promise<{ eventId: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const text = await req.text();
    if (new TextEncoder().encode(text).byteLength > 1024 * 1024) {
      throw new AppError("INVALID_INPUT", "Request payload exceeds the 1 MB limit.");
    }
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      throw new AppError("INVALID_INPUT", "Request body must be valid JSON.");
    }
    const rawMutations = Array.isArray(body)
      ? body
      : typeof body === "object" && body !== null
        ? ((body as Record<string, unknown>).mutations ??
          (body as Record<string, unknown>).records ??
          (body as Record<string, unknown>).changes)
        : undefined;
    if (!Array.isArray(rawMutations)) {
      throw new AppError("INVALID_INPUT", "Provide a mutations array.");
    }
    if (rawMutations.length > 200) {
      throw new AppError("INVALID_INPUT", "At most 200 attendance mutations are allowed per request.");
    }
    const mutations: OfflineAttendanceMutationInput[] = rawMutations.map((item) => {
      if (typeof item !== "object" || item === null) {
        return {
          clientMutationId: "",
          dayId: "",
          participantId: "",
          present: false,
          recordedAt: "",
        };
      }
      const value = item as Record<string, unknown>;
      const presentValue = value.present ?? value.presentState ?? value.checkedIn;
      return {
        clientMutationId: String(value.clientMutationId ?? value.mutationId ?? value.id ?? ""),
        dayId: String(value.dayId ?? value.day ?? ""),
        participantId: String(value.participantId ?? value.participant ?? ""),
        present: presentValue === true || presentValue === "PRESENT" || presentValue === "present" || presentValue === 1
          ? true
          : presentValue === false || presentValue === "ABSENT" || presentValue === "absent" || presentValue === 0
            ? false
            : (presentValue as never),
        recordedAt: String(value.recordedAt ?? value.recordedTimestamp ?? value.timestamp ?? ""),
      };
    });
    const { eventId } = await ctx.params;
    const result = await batchOfflineAttendance(await requireHost(), eventId, mutations);
    return Response.json({ ...result, outcomes: result.results });
  } catch (error) {
    return toErrorResponse(error);
  }
}
