export const LIBRARY_FORMATS = [
  "PDF",
  "Video",
  "Infographic",
  "PPT",
  "Animation",
] as const;

export type KnownLibraryFormat = (typeof LIBRARY_FORMATS)[number];

/**
 * Strictly allowlisted shape returned to the staff UI and `/api/library`.
 * Internal tracker columns (`Assigned to`, `% Complete`, `Due date`,
 * `Priority`, `Notes`, `Flag`) are never represented or returned.
 */
export type LibraryItem = {
  id: string;
  name: string;
  description: string;
  format: string;
  audience: string;
  link: string;
  lastUpdated: string | null;
  thumbnailUrl: string | null;
};

export type LibraryResult = {
  items: LibraryItem[];
  stale: boolean;
  error: boolean;
  fetchedAt: string | null;
};

/**
 * Adapter interface so the Google Sheets backend can be swapped
 * for a database (e.g. Supabase Postgres) without changing callers.
 */
export interface LibraryAdapter {
  getItems(): Promise<LibraryItem[]>;
}

export const LIBRARY_CACHE_TAG = "resource-library";
export const LIBRARY_REVALIDATE_SECONDS = 300;
