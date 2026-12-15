import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import type {
  LibraryCategory,
  LibraryItem,
  LibraryMaterialStats,
} from "./types";

export type LibrarySnapshot = {
  items: LibraryItem[];
  categories?: LibraryCategory[];
  stats?: LibraryMaterialStats | null;
  fetchedAt: string;
};

export interface LibrarySnapshotStore {
  read(): Promise<LibrarySnapshot | null>;
  write(snapshot: LibrarySnapshot): Promise<void>;
}

const DEFAULT_CACHE_BUCKET = "library-cache";
const SNAPSHOT_PATH = "library-items.json";

let memorySnapshot: LibrarySnapshot | null = null;
let cacheBucketEnsured = false;

function isValidSnapshot(value: unknown): value is LibrarySnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<LibrarySnapshot>;
  return (
    Array.isArray(candidate.items) &&
    typeof candidate.fetchedAt === "string"
  );
}

/**
 * Keeps the last known good library snapshot in memory and (best-effort)
 * in a PRIVATE Supabase Storage bucket (`public: false`) so error states
 * can still display cached resources after a cold start without ever
 * exposing library metadata publicly.
 */
export function createDefaultSnapshotStore(
  bucketName: string = process.env.LIBRARY_CACHE_BUCKET?.trim() ||
    DEFAULT_CACHE_BUCKET
): LibrarySnapshotStore {
  const hasSupabase = () =>
    Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
    );

  async function ensurePrivateBucket() {
    if (cacheBucketEnsured || !hasSupabase()) return;
    const supabase = adminClient();
    const { error } = await supabase.storage.createBucket(bucketName, {
      public: false,
      fileSizeLimit: 2 * 1024 * 1024,
      allowedMimeTypes: ["application/json"],
    });
    if (!error || /already exists|duplicate/i.test(error.message)) {
      cacheBucketEnsured = true;
    }
  }

  return {
    async read() {
      if (memorySnapshot) return memorySnapshot;
      if (!hasSupabase()) return null;

      try {
        const supabase = adminClient();
        const { data, error } = await supabase.storage
          .from(bucketName)
          .download(SNAPSHOT_PATH);
        if (error || !data) return null;

        const parsed: unknown = JSON.parse(await data.text());
        if (isValidSnapshot(parsed)) {
          memorySnapshot = parsed;
          return parsed;
        }
      } catch {
        // Non-fatal: no cached snapshot available yet
      }
      return null;
    },

    async write(snapshot) {
      memorySnapshot = snapshot;
      if (!hasSupabase()) return;

      try {
        await ensurePrivateBucket();
        const supabase = adminClient();
        const body = new TextEncoder().encode(JSON.stringify(snapshot));
        await supabase.storage.from(bucketName).upload(SNAPSHOT_PATH, body, {
          contentType: "application/json",
          cacheControl: "0",
          upsert: true,
        });
      } catch (err) {
        console.error(
          "[resource-library] Could not persist fallback cache snapshot:",
          err
        );
      }
    },
  };
}
