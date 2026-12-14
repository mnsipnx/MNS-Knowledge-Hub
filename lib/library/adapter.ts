import "server-only";
import { getGoogleAccessToken } from "./google-auth";
import { fetchListsSheetRows, fetchTrackerSheetRows } from "./sheets";
import type { LibrarySnapshotStore } from "./snapshot";
import { syncThumbnailsForCandidates } from "./thumbnails";
import { parseCategoryListRows, parseSheetRows } from "./transform";
import type {
  LibraryAdapter,
  LibraryAdapterData,
  LibraryCategory,
  LibraryItem,
  LibraryResult,
} from "./types";

function normalizeCachedItems(items: LibraryItem[]): LibraryItem[] {
  return items.map((item) => ({
    ...item,
    category: typeof item.category === "string" ? item.category : "",
    tags: Array.isArray(item.tags)
      ? item.tags.filter((tag): tag is string => typeof tag === "string")
      : [],
  }));
}

function normalizeCachedCategories(
  categories: LibraryCategory[] | undefined
): LibraryCategory[] {
  if (!Array.isArray(categories)) return [];
  return categories.filter(
    (c): c is LibraryCategory =>
      Boolean(c) &&
      typeof c.name === "string" &&
      typeof c.order === "number" &&
      Number.isFinite(c.order)
  );
}

/**
 * Google Sheets implementation of `LibraryAdapter`.
 * Swap this factory for a database-backed adapter later without touching UI or routes.
 */
export function createSheetsLibraryAdapter(): LibraryAdapter {
  return {
    async getLibraryData(): Promise<LibraryAdapterData> {
      const accessToken = await getGoogleAccessToken();
      const [trackerRows, listsRows] = await Promise.all([
        fetchTrackerSheetRows({ accessToken }),
        fetchListsSheetRows({ accessToken }),
      ]);
      const categories = parseCategoryListRows(listsRows);
      const candidates = parseSheetRows(trackerRows);
      const items = await syncThumbnailsForCandidates(candidates, {
        accessToken,
      });
      return { items, categories };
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
    const { items, categories } = await adapter.getLibraryData();
    const fetchedAt = new Date().toISOString();
    await snapshotStore.write({ items, categories, fetchedAt });
    return {
      items,
      categories,
      stale: false,
      error: false,
      fetchedAt,
    };
  } catch (err) {
    console.error("[resource-library] Failed to fetch library items:", err);
    const cached = await snapshotStore.read();
    if (cached) {
      return {
        items: normalizeCachedItems(cached.items),
        categories: normalizeCachedCategories(cached.categories),
        stale: true,
        error: true,
        fetchedAt: cached.fetchedAt,
      };
    }
    return {
      items: [],
      categories: [],
      stale: false,
      error: true,
      fetchedAt: null,
    };
  }
}
