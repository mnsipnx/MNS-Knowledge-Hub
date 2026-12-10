import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { getGoogleAccessToken } from "./google-auth";
import { extractDriveFileId, type MappedRowCandidate } from "./transform";
import type { LibraryItem } from "./types";

export const DEFAULT_THUMBNAIL_BUCKET = "library-thumbnails";
const THUMBNAIL_FOLDER = "thumbnails";
const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024; // 5 MB
const SYNC_CONCURRENCY = 4;

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export interface ThumbnailStorage {
  ensureBucket(): Promise<void>;
  listExistingThumbnails(): Promise<Map<string, string>>;
  uploadThumbnail(
    objectPath: string,
    bytes: Uint8Array,
    contentType: string
  ): Promise<string | null>;
  getPublicUrl(objectPath: string): string;
}

let bucketEnsured = false;

export function createSupabaseThumbnailStorage(
  bucketName: string = process.env.LIBRARY_THUMBNAIL_BUCKET?.trim() ||
    DEFAULT_THUMBNAIL_BUCKET
): ThumbnailStorage {
  return {
    async ensureBucket() {
      if (bucketEnsured) return;
      const supabase = adminClient();
      const { error } = await supabase.storage.createBucket(bucketName, {
        public: true,
        fileSizeLimit: MAX_THUMBNAIL_BYTES,
        allowedMimeTypes: Object.keys(ALLOWED_IMAGE_TYPES),
      });
      // Ignore "already exists" errors; log any other unexpected error
      if (error && !/already exists|duplicate/i.test(error.message)) {
        console.error(
          "[resource-library] Could not ensure thumbnail bucket:",
          error.message
        );
      } else {
        bucketEnsured = true;
      }
    },

    async listExistingThumbnails() {
      const existing = new Map<string, string>();
      try {
        const supabase = adminClient();
        const { data, error } = await supabase.storage
          .from(bucketName)
          .list(THUMBNAIL_FOLDER, { limit: 1000 });

        if (error) {
          console.error(
            "[resource-library] Could not list cached thumbnails:",
            error.message
          );
          return existing;
        }

        for (const entry of data ?? []) {
          if (!entry.name) continue;
          const fullPath = `${THUMBNAIL_FOLDER}/${entry.name}`;
          existing.set(entry.name, this.getPublicUrl(fullPath));
        }
      } catch (err) {
        console.error("[resource-library] Thumbnail listing failed:", err);
      }
      return existing;
    },

    async uploadThumbnail(objectPath, bytes, contentType) {
      const supabase = adminClient();
      const { error } = await supabase.storage
        .from(bucketName)
        .upload(objectPath, bytes, {
          contentType,
          cacheControl: "31536000",
          upsert: true,
        });

      if (error) {
        console.error(
          `[resource-library] Failed to upload thumbnail (${objectPath}):`,
          error.message
        );
        return null;
      }

      return this.getPublicUrl(objectPath);
    },

    getPublicUrl(objectPath) {
      const supabase = adminClient();
      const { data } = supabase.storage.from(bucketName).getPublicUrl(objectPath);
      return data.publicUrl;
    },
  };
}

type DriveFileMetadata = {
  id?: string;
  mimeType?: string;
  hasThumbnail?: boolean;
  thumbnailLink?: string;
  modifiedTime?: string;
};

function buildHighResThumbnailUrl(thumbnailLink: string): string {
  // Google Drive thumbnails typically end with `=s220`. Request `=s800` for crisp 16:9 cards.
  return thumbnailLink.replace(/=s\d+$/, "=s800");
}

function sanitizeVersionStamp(modifiedTime?: string): string {
  if (!modifiedTime) return "v1";
  const digits = modifiedTime.replace(/[^0-9]/g, "").slice(0, 14);
  return digits || "v1";
}

function detectExtension(contentType: string | null): { ext: string; mime: string } | null {
  if (!contentType) return null;
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  const ext = ALLOWED_IMAGE_TYPES[mime];
  return ext ? { ext, mime } : null;
}

async function downloadThumbnailBytes(
  thumbnailLink: string,
  accessToken: string,
  fetchImpl: typeof fetch
): Promise<{ bytes: Uint8Array; contentType: string; ext: string } | null> {
  const highResUrl = buildHighResThumbnailUrl(thumbnailLink);
  const urlsToTry = highResUrl !== thumbnailLink ? [highResUrl, thumbnailLink] : [thumbnailLink];

  for (const url of urlsToTry) {
    // Try with Bearer token first (required for private Drive thumbnails), then without if rejected.
    const authModes = [true, false];
    for (const withAuth of authModes) {
      try {
        const res = await fetchImpl(url, {
          method: "GET",
          headers: withAuth ? { Authorization: `Bearer ${accessToken}` } : undefined,
          cache: "no-store",
        });

        if (!res.ok) continue;

        const detected = detectExtension(res.headers.get("content-type"));
        if (!detected) continue;

        const buffer = await res.arrayBuffer();
        if (buffer.byteLength === 0 || buffer.byteLength > MAX_THUMBNAIL_BYTES) {
          continue;
        }

        return {
          bytes: new Uint8Array(buffer),
          contentType: detected.mime,
          ext: detected.ext,
        };
      } catch {
        // Try next URL / auth mode
      }
    }
  }

  return null;
}

export type SyncDriveThumbnailOptions = {
  fileId: string;
  accessToken: string;
  storage: ThumbnailStorage;
  existingThumbnails: Map<string, string>;
  fetchImpl?: typeof fetch;
};

/**
 * Fetches a Google Drive file's thumbnail (first slide for Slides/PPT, first page
 * for PDF, preview frame for Video), downloads it, and stores it in file storage
 * so the returned URL is stable and never relies on Drive's temporary thumbnailLink.
 */
export async function syncDriveThumbnail(
  options: SyncDriveThumbnailOptions
): Promise<string | null> {
  const { fileId, accessToken, storage, existingThumbnails } = options;
  const fetchImpl = options.fetchImpl ?? fetch;

  // Check if we already have an older cached version in case Drive is temporarily unavailable
  const fallbackPrefix = `${fileId}-`;
  let previousCachedUrl: string | null = null;
  for (const [name, url] of existingThumbnails.entries()) {
    if (name.startsWith(fallbackPrefix)) {
      previousCachedUrl = url;
      break;
    }
  }

  let metadata: DriveFileMetadata;
  try {
    const metaUrl =
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}` +
      "?fields=id,mimeType,hasThumbnail,thumbnailLink,modifiedTime&supportsAllDrives=true";

    const metaRes = await fetchImpl(metaUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!metaRes.ok) {
      console.error(
        `[resource-library] Drive metadata request failed for ${fileId} (${metaRes.status})`
      );
      return previousCachedUrl;
    }

    metadata = (await metaRes.json()) as DriveFileMetadata;
  } catch (err) {
    console.error(
      `[resource-library] Drive metadata request error for ${fileId}:`,
      err
    );
    return previousCachedUrl;
  }

  if (!metadata.hasThumbnail || !metadata.thumbnailLink) {
    return null;
  }

  const versionStamp = sanitizeVersionStamp(metadata.modifiedTime);
  const exactPrefix = `${fileId}-${versionStamp}.`;

  // Reuse already-stored thumbnail if this Drive file version is already cached in storage
  for (const [name, url] of existingThumbnails.entries()) {
    if (name.startsWith(exactPrefix)) {
      return url;
    }
  }

  const downloaded = await downloadThumbnailBytes(
    metadata.thumbnailLink,
    accessToken,
    fetchImpl
  );
  if (!downloaded) {
    console.error(
      `[resource-library] Could not download Drive thumbnail bytes for ${fileId}`
    );
    return previousCachedUrl;
  }

  const fileName = `${fileId}-${versionStamp}.${downloaded.ext}`;
  const objectPath = `${THUMBNAIL_FOLDER}/${fileName}`;
  const storedUrl = await storage.uploadThumbnail(
    objectPath,
    downloaded.bytes,
    downloaded.contentType
  );

  if (storedUrl) {
    existingThumbnails.set(fileName, storedUrl);
    return storedUrl;
  }

  return previousCachedUrl;
}

export type SyncYouTubeThumbnailOptions = {
  videoId: string;
  storage: ThumbnailStorage;
  existingThumbnails: Map<string, string>;
  fetchImpl?: typeof fetch;
};

/**
 * Fetches a YouTube video's preview image (trying maxresdefault then hqdefault)
 * and stores it in file storage so cards load from a stable URL.
 */
export async function syncYouTubeThumbnail(
  options: SyncYouTubeThumbnailOptions
): Promise<string | null> {
  const { videoId, storage, existingThumbnails } = options;
  const fetchImpl = options.fetchImpl ?? fetch;

  const exactPrefix = `yt-${videoId}.`;
  for (const [name, url] of existingThumbnails.entries()) {
    if (name.startsWith(exactPrefix)) {
      return url;
    }
  }

  const candidateUrls = [
    `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/maxresdefault.jpg`,
    `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
  ];

  for (const url of candidateUrls) {
    try {
      const res = await fetchImpl(url, { method: "GET", cache: "no-store" });
      if (!res.ok) continue;

      const detected = detectExtension(res.headers.get("content-type"));
      if (!detected) continue;

      const buffer = await res.arrayBuffer();
      if (buffer.byteLength === 0 || buffer.byteLength > MAX_THUMBNAIL_BYTES) {
        continue;
      }

      const fileName = `yt-${videoId}.${detected.ext}`;
      const objectPath = `${THUMBNAIL_FOLDER}/${fileName}`;
      const storedUrl = await storage.uploadThumbnail(
        objectPath,
        new Uint8Array(buffer),
        detected.mime
      );

      if (storedUrl) {
        existingThumbnails.set(fileName, storedUrl);
        return storedUrl;
      }
    } catch {
      // Try fallback resolution
    }
  }

  console.error(
    `[resource-library] Could not fetch YouTube thumbnail for video ${videoId}`
  );
  return null;
}

/**
 * Resolves stable thumbnail URLs for a list of parsed sheet candidates:
 * 1. If the sheet has an explicit valid https:// Thumbnail column URL:
 *    - If it's a direct image URL (not a Drive viewer link), use it first.
 *    - If it's a Drive file link, sync that Drive file's thumbnail into storage.
 * 2. Otherwise, if "Link to file" is a Google Drive URL, sync its Drive thumbnail
 *    into Supabase Storage.
 * 3. Otherwise, if "Link to file" is a YouTube URL, sync its YouTube thumbnail
 *    into Supabase Storage.
 * 4. If no thumbnail is available, leaves `thumbnailUrl` as `null` (UI shows placeholder).
 */
export async function syncThumbnailsForCandidates(
  candidates: MappedRowCandidate[],
  deps?: {
    accessToken?: string;
    storage?: ThumbnailStorage;
    fetchImpl?: typeof fetch;
  }
): Promise<LibraryItem[]> {
  if (candidates.length === 0) return [];

  const needsDriveSync = candidates.some((c) => {
    if (c.explicitThumbnailUrl) {
      return extractDriveFileId(c.explicitThumbnailUrl) !== null;
    }
    return c.driveFileId !== null;
  });

  const needsYouTubeSync = candidates.some(
    (c) => !c.explicitThumbnailUrl && !c.driveFileId && c.youtubeVideoId !== null
  );

  if (!needsDriveSync && !needsYouTubeSync) {
    return candidates.map((c) => c.item);
  }

  const fetchImpl = deps?.fetchImpl ?? fetch;
  let storage = deps?.storage;
  let accessToken = deps?.accessToken;
  let existingThumbnails = new Map<string, string>();

  try {
    if (!storage) {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        console.error(
          "[resource-library] Supabase storage env vars missing; skipping thumbnail sync"
        );
        return candidates.map((c) => c.item);
      }
      storage = createSupabaseThumbnailStorage();
    }

    if (needsDriveSync && !accessToken) {
      accessToken = await getGoogleAccessToken(fetchImpl);
    }

    await storage.ensureBucket();
    existingThumbnails = await storage.listExistingThumbnails();
  } catch (err) {
    console.error("[resource-library] Thumbnail sync initialization failed:", err);
    return candidates.map((c) => c.item);
  }

  const results: LibraryItem[] = new Array(candidates.length);
  let cursor = 0;

  async function worker() {
    while (cursor < candidates.length) {
      const idx = cursor++;
      const candidate = candidates[idx];

      // Explicit Thumbnail column takes priority
      if (candidate.explicitThumbnailUrl) {
        const explicitDriveId = extractDriveFileId(candidate.explicitThumbnailUrl);
        if (!explicitDriveId) {
          results[idx] = {
            ...candidate.item,
            thumbnailUrl: candidate.explicitThumbnailUrl,
          };
          continue;
        }

        const synced = await syncDriveThumbnail({
          fileId: explicitDriveId,
          accessToken: accessToken!,
          storage: storage!,
          existingThumbnails,
          fetchImpl,
        });
        results[idx] = { ...candidate.item, thumbnailUrl: synced };
        continue;
      }

      if (candidate.driveFileId) {
        const syncedUrl = await syncDriveThumbnail({
          fileId: candidate.driveFileId,
          accessToken: accessToken!,
          storage: storage!,
          existingThumbnails,
          fetchImpl,
        });

        results[idx] = {
          ...candidate.item,
          thumbnailUrl: syncedUrl,
        };
        continue;
      }

      if (candidate.youtubeVideoId) {
        const syncedUrl = await syncYouTubeThumbnail({
          videoId: candidate.youtubeVideoId,
          storage: storage!,
          existingThumbnails,
          fetchImpl,
        });

        results[idx] = {
          ...candidate.item,
          thumbnailUrl: syncedUrl,
        };
        continue;
      }

      results[idx] = { ...candidate.item, thumbnailUrl: null };
    }
  }

  const workerCount = Math.min(SYNC_CONCURRENCY, candidates.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return results;
}
