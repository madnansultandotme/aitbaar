import { NextRequest, NextResponse } from "next/server";
import { getStorage } from "@/lib/storage";
import { AVATAR_KEY_PREFIX, AVATAR_FILE_PATTERN } from "@/lib/avatar";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;

  // Validate filename format
  if (!AVATAR_FILE_PATTERN.test(file)) {
    return new NextResponse("Not found", { status: 404 });
  }

  const key = `${AVATAR_KEY_PREFIX}${file}`;
  const storage = getStorage();

  try {
    const result = await storage.get(key);
    
    if (!result) {
      return new NextResponse("Not found", { status: 404 });
    }

    return new NextResponse(Buffer.from(result.body), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error(`[avatars] Failed to fetch ${key}:`, error);
    return new NextResponse("Not found", { status: 404 });
  }
}
