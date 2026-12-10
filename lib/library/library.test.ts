import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadLibraryItemsFromAdapter } from "./adapter";
import {
  getPlaceholderIconKind,
  shouldUsePlaceholder,
} from "./placeholder";
import type { LibrarySnapshot, LibrarySnapshotStore } from "./snapshot";
import {
  syncThumbnailsForCandidates,
  type ThumbnailStorage,
} from "./thumbnails";
import {
  extractDriveFileId,
  extractYouTubeVideoId,
  formatUpdatedDate,
  parseSheetDate,
  parseSheetRows,
} from "./transform";
import type { LibraryAdapter, LibraryItem } from "./types";

const TRACKER_HEADERS = [
  "ID",
  "Name",
  "Description",
  "Format",
  "Status",
  "Assigned to",
  "% Complete",
  "Due date",
  "Priority",
  "Audience",
  "Link to file",
  "Notes",
  "Last updated",
  "Flag",
  "Thumbnail",
];

const ALLOWED_KEYS = [
  "audience",
  "description",
  "format",
  "id",
  "lastUpdated",
  "link",
  "name",
  "thumbnailUrl",
];

describe("Resource Library filtering, mapping, and sanitisation", () => {
  it("returns only rows where Status is exactly 'Published' (trimmed) and Link to file is non-empty", () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-01",
        "Fiber Activation Playbook",
        "Step-by-step guide for enterprise fiber activation.",
        "PDF",
        "  Published  ",
        "Ada Obi",
        "100%",
        "10-Dec-2026",
        "High",
        "Engineering",
        "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "Internal reviewer comment",
        "06-Dec-2026",
        "Red",
        "",
      ],
      [
        "RES-02",
        "Draft Guide",
        "Should not appear.",
        "PDF",
        "Draft",
        "Chidi",
        "50%",
        "12-Dec-2026",
        "Medium",
        "Staff",
        "https://drive.google.com/file/d/2AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "Secret note",
        "08-Dec-2026",
        "",
        "",
      ],
      [
        "RES-03",
        "Lowercase Status",
        "Case mismatch must be excluded.",
        "Video",
        "published",
        "Tunde",
        "100%",
        "09-Dec-2026",
        "Low",
        "Staff",
        "https://drive.google.com/file/d/3AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "",
        "09-Dec-2026",
        "",
        "",
      ],
      [
        "RES-04",
        "Published Without Link",
        "Missing file URL must be excluded.",
        "PPT",
        "Published",
        "Bola",
        "100%",
        "09-Dec-2026",
        "High",
        "Sales",
        "   ",
        "Waiting for upload",
        "09-Dec-2026",
        "Urgent",
        "",
      ],
      [
        "RES-05",
        "Managed Wi-Fi Deck",
        "Customer pitch deck for managed Wi-Fi.",
        "PowerPoint",
        "Published",
        "Seyi",
        "100%",
        "01-Dec-2026",
        "High",
        "Sales",
        "https://docs.google.com/presentation/d/4AbCdEfGhIjKlMnOpQrStUvWxYz/edit",
        "Confidential pricing note",
        "09-Dec-2026",
        "Green",
        "https://cdn.example.com/thumbs/wifi-deck.png",
      ],
    ];

    const candidates = parseSheetRows(rows);
    assert.equal(candidates.length, 2);

    // Sorted newest first: 09-Dec-2026 before 06-Dec-2026
    assert.equal(candidates[0].item.id, "RES-05");
    assert.equal(candidates[0].item.format, "PPT");
    assert.equal(candidates[0].item.lastUpdated, "2026-12-09");
    assert.equal(
      candidates[0].item.thumbnailUrl,
      "https://cdn.example.com/thumbs/wifi-deck.png"
    );

    assert.equal(candidates[1].item.id, "RES-01");
    assert.equal(candidates[1].item.lastUpdated, "2026-12-06");
  });

  it("never returns internal tracker columns", () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-10",
        "NOC Escalation Runbook",
        "Incident triage steps.",
        "PDF",
        "Published",
        "Sensitive Assignee",
        "95%",
        "15-Dec-2026",
        "P0",
        "NOC",
        "https://drive.google.com/file/d/5AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "Private escalation notes",
        "06-Dec-2026",
        "Blocked",
        "",
      ],
    ];

    const [candidate] = parseSheetRows(rows);
    assert.ok(candidate);

    const keys = Object.keys(candidate.item).sort();
    assert.deepEqual(keys, ALLOWED_KEYS);

    const serialized = JSON.stringify(candidate.item);
    for (const forbidden of [
      "Sensitive Assignee",
      "95%",
      "15-Dec-2026",
      "P0",
      "Private escalation notes",
      "Blocked",
      "assigned",
      "complete",
      "due",
      "priority",
      "notes",
      "flag",
    ]) {
      assert.equal(
        serialized.toLowerCase().includes(forbidden.toLowerCase()),
        false,
        `Internal value/field "${forbidden}" must never appear in mapped item`
      );
    }
  });

  it("drops invalid or non-https links and sanitises untrusted fields", () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "BAD-HTTP",
        "Insecure HTTP Link",
        "Must be dropped.",
        "PDF",
        "Published",
        "",
        "",
        "",
        "",
        "Staff",
        "http://example.com/file.pdf",
        "",
        "06-Dec-2026",
        "",
        "",
      ],
      [
        "BAD-JS",
        "XSS Link",
        "Must be dropped.",
        "PDF",
        "Published",
        "",
        "",
        "",
        "",
        "Staff",
        "javascript:alert(1)",
        "",
        "06-Dec-2026",
        "",
        "",
      ],
      [
        "BAD-CREDS",
        "Embedded Credentials",
        "Must be dropped.",
        "PDF",
        "Published",
        "",
        "",
        "",
        "",
        "Staff",
        "https://user:pass@example.com/file.pdf",
        "",
        "06-Dec-2026",
        "",
        "",
      ],
      [
        "GOOD-CLEAN",
        "<b>Clean</b>\u0000 Title",
        "<script>alert(1)</script>Helpful overview\u200B  here.",
        "Infographic",
        "Published",
        "",
        "",
        "",
        "",
        "<i>All Staff</i>",
        "https://drive.google.com/file/d/6AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "",
        "06-Dec-2026",
        "",
        "javascript:evil()",
      ],
    ];

    const candidates = parseSheetRows(rows);
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].item.id, "GOOD-CLEAN");
    assert.equal(candidates[0].item.name, "Clean Title");
    assert.equal(candidates[0].item.description, "alert(1)Helpful overview here.");
    assert.equal(candidates[0].item.audience, "All Staff");
    // Invalid Thumbnail column URL is dropped to null
    assert.equal(candidates[0].item.thumbnailUrl, null);
  });

  it("parses and formats dates like '06-Dec-2026' and extracts Drive file IDs", () => {
    assert.equal(parseSheetDate("06-Dec-2026"), "2026-12-06");
    assert.equal(formatUpdatedDate("2026-12-06"), "6 Dec 2026");
    assert.equal(parseSheetDate("not-a-date"), null);

    assert.equal(
      extractDriveFileId(
        "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing"
      ),
      "1AbCdEfGhIjKlMnOpQrStUv"
    );
    assert.equal(
      extractDriveFileId(
        "https://docs.google.com/presentation/d/2AbCdEfGhIjKlMnOpQrStUv/edit#slide=id.p"
      ),
      "2AbCdEfGhIjKlMnOpQrStUv"
    );
    assert.equal(
      extractDriveFileId("https://drive.google.com/open?id=3AbCdEfGhIjKlMnOpQrStUv"),
      "3AbCdEfGhIjKlMnOpQrStUv"
    );
    assert.equal(extractDriveFileId("https://example.com/file/d/123456789012"), null);

    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ?t=42"),
      "dQw4w9WgXcQ"
    );
    assert.equal(
      extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
      "dQw4w9WgXcQ"
    );
    assert.equal(extractYouTubeVideoId("https://example.com/watch?v=dQw4w9WgXcQ"), null);
  });
});

describe("Thumbnail sync and placeholder behaviour", () => {
  function createMemoryStorage(): {
    storage: ThumbnailStorage;
    uploads: Map<string, Uint8Array>;
  } {
    const uploads = new Map<string, Uint8Array>();
    const existing = new Map<string, string>();
    const storage: ThumbnailStorage = {
      async ensureBucket() {},
      async listExistingThumbnails() {
        return new Map(existing);
      },
      async uploadThumbnail(objectPath, bytes) {
        uploads.set(objectPath, bytes);
        const url = `https://storage.example.supabase.co/storage/v1/object/public/library-thumbnails/${objectPath}`;
        const fileName = objectPath.replace(/^thumbnails\//, "");
        existing.set(fileName, url);
        return url;
      },
      getPublicUrl(objectPath) {
        return `https://storage.example.supabase.co/storage/v1/object/public/library-thumbnails/${objectPath}`;
      },
    };
    return { storage, uploads };
  }

  it("downloads Drive thumbnails into file storage and never returns Drive's temporary URL", async () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-SLIDE",
        "Q4 Network Architecture",
        "Overview slides.",
        "PPT",
        "Published",
        "",
        "",
        "",
        "",
        "Staff",
        "https://docs.google.com/presentation/d/9AbCdEfGhIjKlMnOpQrStUv/edit",
        "",
        "06-Dec-2026",
        "",
        "",
      ],
      [
        "RES-NOTHUMB",
        "Training Animation",
        "File without Drive thumbnail.",
        "Animation",
        "Published",
        "",
        "",
        "",
        "",
        "Staff",
        "https://drive.google.com/file/d/8AbCdEfGhIjKlMnOpQrStUv/view",
        "",
        "05-Dec-2026",
        "",
        "",
      ],
    ];

    const candidates = parseSheetRows(rows);
    const { storage, uploads } = createMemoryStorage();
    const driveTempUrl = "https://lh3.googleusercontent.com/temp-signed-thumb=s220";

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes("/drive/v3/files/9AbCdEfGhIjKlMnOpQrStUv")) {
        return new Response(
          JSON.stringify({
            id: "9AbCdEfGhIjKlMnOpQrStUv",
            hasThumbnail: true,
            thumbnailLink: driveTempUrl,
            modifiedTime: "2026-12-06T12:00:00.000Z",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("/drive/v3/files/8AbCdEfGhIjKlMnOpQrStUv")) {
        return new Response(
          JSON.stringify({
            id: "8AbCdEfGhIjKlMnOpQrStUv",
            hasThumbnail: false,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.startsWith("https://lh3.googleusercontent.com/")) {
        return new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
          status: 200,
          headers: { "Content-Type": "image/png" },
        });
      }
      return new Response("Not found", { status: 404 });
    };

    const items = await syncThumbnailsForCandidates(candidates, {
      accessToken: "fake-token",
      storage,
      fetchImpl: fakeFetch,
    });

    assert.equal(items.length, 2);

    // First item uses stable storage URL, never Drive's temporary thumbnailLink
    assert.ok(items[0].thumbnailUrl);
    assert.equal(
      items[0].thumbnailUrl?.startsWith(
        "https://storage.example.supabase.co/storage/v1/object/public/library-thumbnails/thumbnails/9AbCdEfGhIjKlMnOpQrStUv-"
      ),
      true
    );
    assert.equal(items[0].thumbnailUrl?.includes("googleusercontent.com"), false);
    assert.equal(uploads.size, 1);

    // Second item has no Drive thumbnail -> null -> UI renders neutral placeholder
    assert.equal(items[1].thumbnailUrl, null);
    assert.equal(shouldUsePlaceholder(items[1].thumbnailUrl), true);
    assert.equal(getPlaceholderIconKind(items[1].format), "Animation");
  });

  it("syncs YouTube thumbnails into file storage with fallback from maxresdefault to hqdefault", async () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-YT",
        "NOC Explainer Video",
        "Walkthrough of our managed network operations center.",
        "Video",
        "Published",
        "",
        "",
        "",
        "",
        "All Staff",
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "",
        "09-Dec-2026",
        "",
        "",
      ],
    ];

    const candidates = parseSheetRows(rows);
    const { storage, uploads } = createMemoryStorage();
    let fetchCalls = 0;

    const fakeFetch: typeof fetch = async (input) => {
      fetchCalls++;
      const url = String(input);
      if (url.endsWith("/maxresdefault.jpg")) {
        return new Response("Not found", { status: 404 });
      }
      if (url.endsWith("/hqdefault.jpg")) {
        return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
          status: 200,
          headers: { "Content-Type": "image/jpeg" },
        });
      }
      return new Response("Not found", { status: 404 });
    };

    const items = await syncThumbnailsForCandidates(candidates, {
      storage,
      fetchImpl: fakeFetch,
    });

    assert.equal(items.length, 1);
    assert.equal(
      items[0].thumbnailUrl,
      "https://storage.example.supabase.co/storage/v1/object/public/library-thumbnails/thumbnails/yt-dQw4w9WgXcQ.jpg"
    );
    assert.equal(uploads.size, 1);
    assert.equal(fetchCalls, 2);

    // Second sync reuses cached thumbnail from storage without fetching YouTube again
    const cachedItems = await syncThumbnailsForCandidates(candidates, {
      storage,
      fetchImpl: fakeFetch,
    });
    assert.equal(cachedItems[0].thumbnailUrl, items[0].thumbnailUrl);
    assert.equal(fetchCalls, 2);
  });

  it("uses placeholder when no thumbnail exists or when an image fails to load", () => {
    assert.equal(shouldUsePlaceholder(null), true);
    assert.equal(shouldUsePlaceholder(undefined), true);
    assert.equal(shouldUsePlaceholder(""), true);
    assert.equal(shouldUsePlaceholder("http://insecure.example/a.png"), true);
    assert.equal(shouldUsePlaceholder("https://storage.example/a.png", true), true);
    assert.equal(shouldUsePlaceholder("https://storage.example/a.png", false), false);

    assert.equal(getPlaceholderIconKind("PDF"), "PDF");
    assert.equal(getPlaceholderIconKind("Video"), "Video");
    assert.equal(getPlaceholderIconKind("Infographic"), "Infographic");
    assert.equal(getPlaceholderIconKind("PPT"), "PPT");
    assert.equal(getPlaceholderIconKind("Animation"), "Animation");
    assert.equal(getPlaceholderIconKind("Unknown"), "Default");
  });
});

describe("Error fallback caching", () => {
  it("falls back to last cached items and hides raw error details when upstream fails", async () => {
    let stored: LibrarySnapshot | null = null;
    const snapshotStore: LibrarySnapshotStore = {
      async read() {
        return stored;
      },
      async write(snap) {
        stored = snap;
      },
    };

    const sampleItem: LibraryItem = {
      id: "RES-99",
      name: "Cached Guide",
      description: "Previously fetched resource.",
      format: "PDF",
      audience: "Staff",
      link: "https://drive.google.com/file/d/7AbCdEfGhIjKlMnOpQrStUv/view",
      lastUpdated: "2026-12-06",
      thumbnailUrl: null,
    };

    const healthyAdapter: LibraryAdapter = {
      async getItems() {
        return [sampleItem];
      },
    };

    const ok = await loadLibraryItemsFromAdapter(healthyAdapter, snapshotStore);
    assert.equal(ok.error, false);
    assert.equal(ok.stale, false);
    assert.equal(ok.items.length, 1);

    const brokenAdapter: LibraryAdapter = {
      async getItems() {
        throw new Error("SECRET_INTERNAL_STACK_TRACE_12345");
      },
    };

    const originalConsoleError = console.error;
    let logged = false;
    console.error = () => {
      logged = true;
    };
    try {
      const fallback = await loadLibraryItemsFromAdapter(
        brokenAdapter,
        snapshotStore
      );
      assert.equal(logged, true);
      assert.equal(fallback.error, true);
      assert.equal(fallback.stale, true);
      assert.deepEqual(fallback.items, [sampleItem]);
      assert.equal(
        JSON.stringify(fallback).includes("SECRET_INTERNAL_STACK_TRACE_12345"),
        false
      );
    } finally {
      console.error = originalConsoleError;
    }
  });
});
