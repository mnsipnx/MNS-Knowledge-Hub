import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { LIBRARY_CACHE_TAG } from "@/lib/library/types";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

function extractSecret(request: NextRequest): string | null {
  const auth = request.headers.get("authorization");
  if (auth) {
    const match = auth.match(/^Bearer\s+(.+)$/i);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }

  const headerSecret = request.headers.get("x-revalidate-secret")?.trim();
  if (headerSecret) {
    return headerSecret;
  }

  return null;
}

function secretsMatch(provided: string, expected: string): boolean {
  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Protected on-demand revalidation endpoint so Google Sheets (via Apps Script
 * on-edit trigger) can refresh the Resource Library immediately.
 */
export async function POST(request: NextRequest) {
  const expected = process.env.REVALIDATE_SECRET?.trim();
  if (!expected) {
    console.error("[resource-library] REVALIDATE_SECRET is not configured");
    return NextResponse.json(
      { error: "Revalidation is not configured" },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const provided = extractSecret(request);
  if (!provided || !secretsMatch(provided, expected)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // Expire immediately so the next request fetches fresh data from the sheet.
  revalidateTag(LIBRARY_CACHE_TAG, { expire: 0 });
  revalidatePath("/staff");
  revalidatePath("/staff/resources");

  return NextResponse.json(
    {
      revalidated: true,
      tag: LIBRARY_CACHE_TAG,
      revalidatedAt: new Date().toISOString(),
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
