export const LIBRARY_FORMATS = [
  "PDF",
  "Video",
  "Infographic",
  "PPT",
  "Animation",
] as const;

export type KnownLibraryFormat = (typeof LIBRARY_FORMATS)[number];

export const MORE_RESOURCES_CATEGORY = "More resources";

export type LibraryCategory = {
  name: string;
  order: number;
};

/**
 * Strictly allowlisted shape returned to the staff UI and `/api/library`.
 * Internal tracker columns (`Assigned to`, `% Complete`, `Due date`,
 * `Priority`, `Notes`, `Flag`) are never represented or returned.
 */
export type LibraryItem = {
  id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  format: string;
  audience: string;
  link: string;
  lastUpdated: string | null;
  thumbnailUrl: string | null;
};

export type LibraryCategorySection = {
  category: string;
  items: LibraryItem[];
  isFallback: boolean;
};

export type LibraryMaterialStats = {
  publishedCount: number;
  totalCount: number;
};

export type LibraryAdapterData = {
  items: LibraryItem[];
  categories: LibraryCategory[];
  stats?: LibraryMaterialStats;
};

export type LibraryResult = {
  items: LibraryItem[];
  categories: LibraryCategory[];
  stats: LibraryMaterialStats | null;
  stale: boolean;
  error: boolean;
  fetchedAt: string | null;
};

/**
 * Adapter interface so the Google Sheets backend can be swapped
 * for a database (e.g. Supabase Postgres) without changing callers.
 */
export interface LibraryAdapter {
  getLibraryData(): Promise<LibraryAdapterData>;
}

export const LIBRARY_CACHE_TAG = "resource-library";
export const LIBRARY_REVALIDATE_SECONDS = 300;
