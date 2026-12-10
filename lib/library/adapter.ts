import "server-only";
import { getGoogleAccessToken } from "./google-auth";
import { fetchTrackerSheetRows } from "./sheets";
import type { LibrarySnapshotStore } from "./snapshot";
import { syncThumbnailsForCandidates } from "./thumbnails";
import { parseSheetRows } from "./transform";
import type { LibraryAdapter, LibraryItem, LibraryResult } from "./types";

/**
 * Google Sheets implementation of `LibraryAdapter`.
 * Swap this factory for a database-backed adapter later without touching UI or routes.
 */
export function createSheetsLibraryAdapter(): LibraryAdapter {
  return {
    async getItems(): Promise<LibraryItem[]> {
      const accessToken = await getGoogleAccessToken();
      const rows = await fetchTrackerSheetRows({ accessToken });
      const candidates = parseSheetRows(rows);
      return syncThumbnailsForCandidates(candidates, { accessToken });
    },
  };
}

/**
 * Executes a `LibraryAdapter`, updates the fallback snapshot on success,
 * and falls back to the last cached snapshot on error. Logs fetch errors
 * server-side and never leaks raw error strings to callers.
 */
export async function loadLibraryItemsFromAdapter(
  adapter: LibraryAdapter,
  snapshotStore: LibrarySnapshotStore
): Promise<LibraryResult> {
  try {
    const items = await adapter.getItems();
    const fetchedAt = new Date().toISOString();
    await snapshotStore.write({ items, fetchedAt });
    return {
      items,
      stale: false,
      error: false,
      fetchedAt,
    };
  } catch (err) {
    console.error("[resource-library] Failed to fetch library items:", err);
    const cached = await snapshotStore.read();
    if (cached) {
      return {
        items: cached.items,
        stale: true,
        error: true,
        fetchedAt: cached.fetchedAt,
      };
    }
    return {
      items: [],
      stale: false,
      error: true,
      fetchedAt: null,
    };
  }
}
