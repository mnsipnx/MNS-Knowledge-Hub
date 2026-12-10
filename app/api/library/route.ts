import { NextResponse } from "next/server";
import { getProfile } from "@/lib/auth";
import { getLibraryItems } from "@/lib/library";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store",
};

/**
 * Staff-only Resource Library API endpoint.
 * Rejects unauthenticated visitors (401) and non-staff roles (403).
 */
export async function GET() {
  const profile = await getProfile();
  if (!profile) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (profile.role !== "staff") {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const result = await getLibraryItems();
  return NextResponse.json(result, {
    status: 200,
    headers: NO_STORE_HEADERS,
  });
}
