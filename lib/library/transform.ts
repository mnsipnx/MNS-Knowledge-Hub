import {
  MORE_RESOURCES_CATEGORY,
  type LibraryCategory,
  type LibraryCategorySection,
  type LibraryItem,
  type LibraryMaterialStats,
} from "./types";

const MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const FORMAT_ALIASES: Record<string, string> = {
  pdf: "PDF",
  video: "Video",
  mp4: "Video",
  infographic: "Infographic",
  ppt: "PPT",
  pptx: "PPT",
  powerpoint: "PPT",
  slides: "PPT",
  presentation: "PPT",
  animation: "Animation",
  animated: "Animation",
  gif: "Animation",
};

const DRIVE_FILE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;
const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/**
 * Treat spreadsheet content as untrusted: strip control characters,
 * bidirectional/zero-width characters, HTML tags, collapse whitespace,
 * and clamp to a safe maximum length.
 */
export function sanitiseText(raw: unknown, maxLength: number): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Only allow clean https:// URLs without embedded credentials.
 */
export function sanitiseHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\uFEFF]/g, "")
    .trim();
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (!parsed.hostname) return null;
  if (parsed.username || parsed.password) return null;

  return parsed.toString();
}

export function normalizeFormat(raw: unknown): string {
  const clean = sanitiseText(raw, 40);
  if (!clean) return "PDF";
  const alias = FORMAT_ALIASES[clean.toLowerCase()];
  return alias ?? clean;
}

/**
 * Parses an optional comma-separated Tags cell into sanitised, deduplicated tags.
 */
export function parseTags(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const part of raw.split(",")) {
    const clean = sanitiseText(part, 50);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(clean);
  }

  return tags;
}

/**
 * Parse dates such as "06-Dec-2026", "6 Dec 2026", "2026-12-06", or ISO strings
 * into a canonical UTC date string "YYYY-MM-DD" (or null if invalid).
 */
export function parseSheetDate(raw: unknown): string | null {
  const text = sanitiseText(raw, 64);
  if (!text) return null;

  // 1. DD-MMM-YYYY or DD MMM YYYY (e.g. "06-Dec-2026", "6 Dec 2026")
  const dmyWord = text.match(/^(\d{1,2})[\s/-]+([A-Za-z]{3,9})[\s/-]+(\d{4})$/);
  if (dmyWord) {
    const day = Number(dmyWord[1]);
    const month = MONTHS[dmyWord[2].toLowerCase()];
    const year = Number(dmyWord[3]);
    return toValidIsoDate(year, month, day);
  }

  // 2. MMM DD, YYYY (e.g. "Dec 06, 2026")
  const mdyWord = text.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (mdyWord) {
    const month = MONTHS[mdyWord[1].toLowerCase()];
    const day = Number(mdyWord[2]);
    const year = Number(mdyWord[3]);
    return toValidIsoDate(year, month, day);
  }

  // 3. YYYY-MM-DD (optionally followed by time)
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (iso) {
    return toValidIsoDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }

  // 4. DD/MM/YYYY (en-GB convention)
  const dmyNum = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmyNum) {
    const first = Number(dmyNum[1]);
    const second = Number(dmyNum[2]);
    const year = Number(dmyNum[3]);
    // Prefer DD/MM/YYYY; fall back to MM/DD/YYYY only if second > 12
    if (second <= 12) {
      return toValidIsoDate(year, second - 1, first);
    }
    if (first <= 12) {
      return toValidIsoDate(year, first - 1, second);
    }
  }

  return null;
}

function toValidIsoDate(
  year: number,
  monthIndex: number | undefined,
  day: number
): string | null {
  if (
    monthIndex === undefined ||
    !Number.isInteger(year) ||
    !Number.isInteger(day) ||
    year < 1970 ||
    year > 2100 ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const dt = new Date(Date.UTC(year, monthIndex, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== monthIndex ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }

  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * Formats a canonical "YYYY-MM-DD" string for card display, e.g. "6 Dec 2026".
 */
export function formatUpdatedDate(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  if (Number.isNaN(dt.getTime())) return null;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Extracts a Google Drive file ID from common Drive, Slides, Docs, or Sheets URLs.
 */
export function extractDriveFileId(rawUrl: string): string | null {
  const safe = sanitiseHttpsUrl(rawUrl);
  if (!safe) return null;

  const parsed = new URL(safe);
  const host = parsed.hostname.toLowerCase();
  if (host !== "drive.google.com" && host !== "docs.google.com") {
    return null;
  }

  // Matches /file/d/<id>, /presentation/d/<id>, /document/d/<id>, /spreadsheets/d/<id>
  // Also handles /u/0/ prefixed paths
  const pathMatch = parsed.pathname.match(
    /\/(?:file|presentation|document|spreadsheets)\/d\/([a-zA-Z0-9_-]+)/
  );
  if (pathMatch && DRIVE_FILE_ID_RE.test(pathMatch[1])) {
    return pathMatch[1];
  }

  // Matches /open?id=<id> or /uc?id=<id>
  const queryId = parsed.searchParams.get("id");
  if (queryId && DRIVE_FILE_ID_RE.test(queryId)) {
    return queryId;
  }

  return null;
}

/**
 * Extracts an 11-character YouTube video ID from standard watch, youtu.be,
 * shorts, embed, or live URLs.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  const safe = sanitiseHttpsUrl(rawUrl);
  if (!safe) return null;

  const parsed = new URL(safe);
  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_HOSTS.has(host)) return null;

  if (host === "youtu.be" || host === "www.youtu.be") {
    const id = parsed.pathname.split("/").filter(Boolean)[0];
    return id && YOUTUBE_VIDEO_ID_RE.test(id) ? id : null;
  }

  const vParam = parsed.searchParams.get("v");
  if (vParam && YOUTUBE_VIDEO_ID_RE.test(vParam)) {
    return vParam;
  }

  const pathMatch = parsed.pathname.match(
    /^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})(?:\/|$)/
  );
  if (pathMatch && YOUTUBE_VIDEO_ID_RE.test(pathMatch[1])) {
    return pathMatch[1];
  }

  return null;
}

export type MappedRowCandidate = {
  item: LibraryItem;
  explicitThumbnailUrl: string | null;
  driveFileId: string | null;
  youtubeVideoId: string | null;
};

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, " ");
}

const CATEGORY_LIST_HEADERS = new Set([
  "category",
  "categories",
  "category name",
]);

const CATEGORY_ORDER_HEADERS = new Set([
  "category order",
  "display order",
  "sort order",
  "order",
]);

/**
 * Parses the "Lists" tab rows (row 1 = headers) to read category names and
 * display order without hard-coding categories.
 */
export function parseCategoryListRows(rows: string[][]): LibraryCategory[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];

  const headers = rows[0].map((h) => normalizeHeader(String(h ?? "")));
  const categoryIdx = headers.findIndex((h) => CATEGORY_LIST_HEADERS.has(h));
  if (categoryIdx === -1) return [];

  // Resolve the order column by header name, preferring "category order" or
  // an order column adjacent to the Category column when Lists holds multiple tables.
  const orderCandidates: Array<{ idx: number; header: string }> = [];
  headers.forEach((h, idx) => {
    if (idx !== categoryIdx && CATEGORY_ORDER_HEADERS.has(h)) {
      orderCandidates.push({ idx, header: h });
    }
  });

  const explicitCategoryOrder = orderCandidates.find(
    (c) => c.header === "category order"
  );
  const adjacentOrder = orderCandidates.find(
    (c) => Math.abs(c.idx - categoryIdx) === 1
  );
  const orderIdx =
    explicitCategoryOrder?.idx ??
    adjacentOrder?.idx ??
    orderCandidates[0]?.idx;

  type ParsedEntry = {
    name: string;
    parsedOrder: number | null;
    rowIndex: number;
  };

  const entries: ParsedEntry[] = [];
  const seen = new Set<string>();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const name = sanitiseText(row[categoryIdx], 100);
    if (!name) continue;

    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let parsedOrder: number | null = null;
    if (orderIdx !== undefined) {
      const rawOrder = sanitiseText(row[orderIdx], 32);
      if (rawOrder !== "") {
        const num = Number(rawOrder);
        if (Number.isFinite(num)) {
          parsedOrder = num;
        }
      }
    }

    entries.push({ name, parsedOrder, rowIndex: i });
  }

  let maxFiniteOrder = 0;
  let hasFiniteOrder = false;
  for (const entry of entries) {
    if (entry.parsedOrder !== null) {
      if (!hasFiniteOrder || entry.parsedOrder > maxFiniteOrder) {
        maxFiniteOrder = entry.parsedOrder;
        hasFiniteOrder = true;
      }
    }
  }

  let fallbackOrder = hasFiniteOrder ? Math.floor(maxFiniteOrder) + 1 : 1;
  const resolved = entries.map((entry) => ({
    name: entry.name,
    order: entry.parsedOrder !== null ? entry.parsedOrder : fallbackOrder++,
    hasExplicitOrder: entry.parsedOrder !== null,
    rowIndex: entry.rowIndex,
  }));

  resolved.sort((a, b) => {
    if (a.hasExplicitOrder !== b.hasExplicitOrder) {
      return a.hasExplicitOrder ? -1 : 1;
    }
    if (a.order !== b.order) {
      return a.order - b.order;
    }
    return a.rowIndex - b.rowIndex;
  });

  return resolved.map(({ name, order }) => ({ name, order }));
}

/**
 * Filters and maps raw 2D sheet rows (row 1 = headers) into strictly allowlisted
 * LibraryItem candidates, sorted newest-first by `lastUpdated`.
 *
 * Rules:
 * - Reads all columns by header name, never by column position.
 * - Status must be exactly "Published" after trimming whitespace.
 * - "Link to file" must be non-empty and a valid https:// URL.
 * - "Category" must be non-empty.
 * - Never includes Assigned to, % Complete, Due date, Priority, Notes, or Flag.
 */
export function parseSheetRows(rows: string[][]): MappedRowCandidate[] {
  if (!Array.isArray(rows) || rows.length < 2) return [];

  const headers = rows[0].map((h) => normalizeHeader(String(h ?? "")));
  const colIndex = new Map<string, number>();
  headers.forEach((h, idx) => {
    if (h && !colIndex.has(h)) {
      colIndex.set(h, idx);
    }
  });

  const cell = (row: string[], headerName: string): string => {
    const idx = colIndex.get(headerName);
    if (idx === undefined) return "";
    const val = row[idx];
    return typeof val === "string" ? val : String(val ?? "");
  };

  const candidates: MappedRowCandidate[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    // Exact match on "Published" after trimming whitespace
    const status = cell(row, "status").trim();
    if (status !== "Published") continue;

    // Link to file must be non-empty and a valid https:// URL
    const rawLink = cell(row, "link to file").trim();
    if (!rawLink) continue;
    const link = sanitiseHttpsUrl(rawLink);
    if (!link) continue;

    // Category must be non-empty
    const category = sanitiseText(cell(row, "category"), 100);
    if (!category) continue;

    const id = sanitiseText(cell(row, "id"), 64) || `resource-${i}`;
    const name = sanitiseText(cell(row, "name"), 160) || "Untitled resource";
    const description = sanitiseText(cell(row, "description"), 400);
    const tags = parseTags(cell(row, "tags"));
    const format = normalizeFormat(cell(row, "format"));
    const audience = sanitiseText(cell(row, "audience"), 60) || "Staff";
    const lastUpdated = parseSheetDate(cell(row, "last updated"));

    // Optional "Thumbnail" column — only accepted if valid https:// URL
    const rawThumb = cell(row, "thumbnail");
    const explicitThumbnailUrl = sanitiseHttpsUrl(rawThumb);

    const driveFileId = extractDriveFileId(link);
    const youtubeVideoId = driveFileId ? null : extractYouTubeVideoId(link);

    // Strictly construct only the 10 allowlisted properties
    const item: LibraryItem = {
      id,
      name,
      description,
      category,
      tags,
      format,
      audience,
      link,
      lastUpdated,
      thumbnailUrl: explicitThumbnailUrl,
    };

    candidates.push({
      item,
      explicitThumbnailUrl,
      driveFileId,
      youtubeVideoId,
    });
  }

  candidates.sort((a, b) => compareLibraryItems(a.item, b.item));
  return candidates;
}

/**
 * Counts all non-empty material rows in the Tracker sheet and how many have
 * status exactly "Published" (after trimming whitespace). Returns aggregate
 * counts only — no internal tracker columns are exposed.
 */
export function parseSheetMaterialStats(rows: string[][]): LibraryMaterialStats {
  if (!Array.isArray(rows) || rows.length < 2) {
    return { publishedCount: 0, totalCount: 0 };
  }

  const headers = rows[0].map((h) => normalizeHeader(String(h ?? "")));
  const statusIdx = headers.indexOf("status");

  let totalCount = 0;
  let publishedCount = 0;

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const hasContent = row.some((cellVal) => {
      const text = typeof cellVal === "string" ? cellVal : String(cellVal ?? "");
      return sanitiseText(text, 40).length > 0;
    });
    if (!hasContent) continue;

    totalCount++;
    if (statusIdx !== -1) {
      const rawStatus = row[statusIdx];
      const status = (
        typeof rawStatus === "string" ? rawStatus : String(rawStatus ?? "")
      ).trim();
      if (status === "Published") {
        publishedCount++;
      }
    }
  }

  return { publishedCount, totalCount };
}

export function compareLibraryItems(a: LibraryItem, b: LibraryItem): number {
  if (a.lastUpdated && b.lastUpdated) {
    if (a.lastUpdated !== b.lastUpdated) {
      return a.lastUpdated > b.lastUpdated ? -1 : 1;
    }
  } else if (a.lastUpdated && !b.lastUpdated) {
    return -1;
  } else if (!a.lastUpdated && b.lastUpdated) {
    return 1;
  }
  return a.name.localeCompare(b.name);
}

/**
 * Resolves an item's display category against the ordered categories from the
 * "Lists" tab. Items with a missing or unknown category resolve to "More resources".
 */
export function resolveItemCategory(
  item: LibraryItem,
  categories: LibraryCategory[]
): string {
  const key = (item.category ?? "").trim().toLowerCase();
  if (!key) return MORE_RESOURCES_CATEGORY;

  for (const cat of categories) {
    const trimmed = cat.name.trim();
    if (trimmed && trimmed.toLowerCase() === key) {
      return trimmed;
    }
  }

  return MORE_RESOURCES_CATEGORY;
}

/**
 * Returns the ordered list of category names that have at least one item,
 * following the "Lists" tab order with "More resources" last (if non-empty).
 */
export function getVisibleCategoryNames(
  items: LibraryItem[],
  categories: LibraryCategory[]
): string[] {
  return groupLibraryItemsByCategory(items, categories).map(
    (section) => section.category
  );
}

/**
 * Filters items by category chip ("All" or a specific category / "More resources"),
 * optional format, and optional search query matching name, description, category,
 * and tags.
 */
export function filterLibraryItems(
  items: LibraryItem[],
  options: {
    category?: string;
    categories?: LibraryCategory[];
    format?: string;
    query?: string;
  } = {}
): LibraryItem[] {
  const categoryFilter = options.category?.trim().toLowerCase() ?? "all";
  const applyCategory = categoryFilter !== "" && categoryFilter !== "all";

  const formatFilter = options.format?.trim().toLowerCase() ?? "all";
  const applyFormat = formatFilter !== "" && formatFilter !== "all";

  const queryTokens = (options.query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return items.filter((item) => {
    if (applyCategory) {
      const resolvedCategory = options.categories
        ? resolveItemCategory(item, options.categories)
        : (item.category ?? "").trim() || MORE_RESOURCES_CATEGORY;
      if (resolvedCategory.toLowerCase() !== categoryFilter) {
        return false;
      }
    }

    if (applyFormat && item.format.trim().toLowerCase() !== formatFilter) {
      return false;
    }

    if (queryTokens.length > 0) {
      const haystack = [
        item.name,
        item.description,
        item.category,
        ...(Array.isArray(item.tags) ? item.tags : []),
      ]
        .join(" ")
        .toLowerCase();

      if (!queryTokens.every((token) => haystack.includes(token))) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Groups items by category using the display order from the "Lists" tab.
 * - Categories with no matching items are omitted.
 * - Items within each category are sorted newest-first.
 * - Items with a missing or unknown category go into a final "More resources" section.
 */
export function groupLibraryItemsByCategory(
  items: LibraryItem[],
  categories: LibraryCategory[]
): LibraryCategorySection[] {
  const orderedCategories = categories
    .map((cat, idx) => ({
      name: cat.name.trim(),
      order: cat.order,
      idx,
    }))
    .filter((cat) => cat.name.length > 0)
    .sort((a, b) => (a.order !== b.order ? a.order - b.order : a.idx - b.idx));

  const canonicalByKey = new Map<string, string>();
  const buckets = new Map<string, LibraryItem[]>();

  for (const cat of orderedCategories) {
    const key = cat.name.toLowerCase();
    if (!canonicalByKey.has(key)) {
      canonicalByKey.set(key, cat.name);
      buckets.set(cat.name, []);
    }
  }

  const fallbackKey = MORE_RESOURCES_CATEGORY.toLowerCase();
  const fallbackListedName = canonicalByKey.get(fallbackKey);
  const moreResources: LibraryItem[] = [];

  for (const item of items) {
    const key = (item.category ?? "").trim().toLowerCase();
    const matchedName = key ? canonicalByKey.get(key) : undefined;
    if (matchedName) {
      buckets.get(matchedName)!.push(item);
    } else if (fallbackListedName) {
      buckets.get(fallbackListedName)!.push(item);
    } else {
      moreResources.push(item);
    }
  }

  const sections: LibraryCategorySection[] = [];

  for (const [categoryName, bucketItems] of buckets.entries()) {
    if (bucketItems.length === 0) continue;
    bucketItems.sort(compareLibraryItems);
    sections.push({
      category: categoryName,
      items: bucketItems,
      isFallback: categoryName.toLowerCase() === fallbackKey,
    });
  }

  if (moreResources.length > 0) {
    moreResources.sort(compareLibraryItems);
    sections.push({
      category: MORE_RESOURCES_CATEGORY,
      items: moreResources,
      isFallback: true,
    });
  }

  return sections;
}
