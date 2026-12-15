import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  createSheetsLibraryAdapter,
  loadLibraryItemsFromAdapter,
} from "./adapter";
import { createDefaultSnapshotStore } from "./snapshot";
import {
  LIBRARY_CACHE_TAG,
  LIBRARY_REVALIDATE_SECONDS,
  type LibraryResult,
} from "./types";

export {
  LIBRARY_CACHE_TAG,
  LIBRARY_FORMATS,
  LIBRARY_REVALIDATE_SECONDS,
  MORE_RESOURCES_CATEGORY,
  type KnownLibraryFormat,
  type LibraryAdapter,
  type LibraryAdapterData,
  type LibraryCategory,
  type LibraryCategorySection,
  type LibraryItem,
  type LibraryMaterialStats,
  type LibraryResult,
} from "./types";
export {
  createSheetsLibraryAdapter,
  loadLibraryItemsFromAdapter,
} from "./adapter";

async function getCachedLibraryItems(): Promise<LibraryResult> {
  "use cache";
  cacheTag(LIBRARY_CACHE_TAG);

  const adapter = createSheetsLibraryAdapter();
  const snapshotStore = createDefaultSnapshotStore();
  const result = await loadLibraryItemsFromAdapter(adapter, snapshotStore);

  if (result.error) {
    // Retry sooner after a transient upstream failure while keeping prerendering valid
    cacheLife({
      stale: 30,
      revalidate: 60,
      expire: 300,
    });
  } else {
    cacheLife({
      stale: 60,
      revalidate: LIBRARY_REVALIDATE_SECONDS, // 5 minutes
      expire: 3600,
    });
  }

  return result;
}

/**
 * Primary server-side adapter entrypoint for fetching Resource Library items.
 * Cached for 5 minutes and tagged with `resource-library` for on-demand revalidation.
 */
export async function getLibraryItems(): Promise<LibraryResult> {
  return getCachedLibraryItems();
}
