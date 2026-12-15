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
  filterLibraryItems,
  formatUpdatedDate,
  getVisibleCategoryNames,
  groupLibraryItemsByCategory,
  parseCategoryListRows,
  parseSheetDate,
  parseSheetMaterialStats,
  parseSheetRows,
  resolveItemCategory,
} from "./transform";
import {
  MORE_RESOURCES_CATEGORY,
  type LibraryAdapter,
  type LibraryCategory,
  type LibraryItem,
} from "./types";

const TRACKER_HEADERS = [
  "ID",
  "Name",
  "Description",
  "Category",
  "Tags",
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
  "category",
  "description",
  "format",
  "id",
  "lastUpdated",
  "link",
  "name",
  "tags",
  "thumbnailUrl",
];

function makeItem(overrides: Partial<LibraryItem> & { id: string }): LibraryItem {
  return {
    name: `Resource ${overrides.id}`,
    description: "",
    category: "Onboarding",
    tags: [],
    format: "PDF",
    audience: "Staff",
    link: `https://drive.google.com/file/d/${overrides.id}AbCdEfGhIjKl/view`,
    lastUpdated: "2026-12-06",
    thumbnailUrl: null,
    ...overrides,
  };
}

describe("Resource Library filtering, mapping, and sanitisation", () => {
  it("returns only Published rows that have a valid Link to file AND a non-empty Category", () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-01",
        "Fiber Activation Playbook",
        "Step-by-step guide for enterprise fiber activation.",
        "Network Operations",
        "fiber, activation, enterprise",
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
        "Network Operations",
        "draft",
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
        "Network Operations",
        "",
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
        "Sales Enablement",
        "sales",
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
        "Published Without Category",
        "Blank category must be excluded by the adapter.",
        "   ",
        "uncategorised",
        "PDF",
        "Published",
        "Kemi",
        "100%",
        "09-Dec-2026",
        "High",
        "Staff",
        "https://drive.google.com/file/d/5AbCdEfGhIjKlMnOpQrStUvWxYz/view",
        "",
        "10-Dec-2026",
        "",
        "",
      ],
      [
        "RES-06",
        "Managed Wi-Fi Deck",
        "Customer pitch deck for managed Wi-Fi.",
        "Sales Enablement",
        "Wi-Fi, Managed, wi-fi, ",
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
    assert.equal(candidates[0].item.id, "RES-06");
    assert.equal(candidates[0].item.format, "PPT");
    assert.equal(candidates[0].item.category, "Sales Enablement");
    assert.deepEqual(candidates[0].item.tags, ["Wi-Fi", "Managed"]);
    assert.equal(candidates[0].item.lastUpdated, "2026-12-09");
    assert.equal(
      candidates[0].item.thumbnailUrl,
      "https://cdn.example.com/thumbs/wifi-deck.png"
    );

    assert.equal(candidates[1].item.id, "RES-01");
    assert.equal(candidates[1].item.category, "Network Operations");
    assert.deepEqual(candidates[1].item.tags, ["fiber", "activation", "enterprise"]);
    assert.equal(candidates[1].item.lastUpdated, "2026-12-06");

    // Aggregate stats: 4 rows have exact status "Published" (after trim) out of 6 non-empty rows
    const stats = parseSheetMaterialStats([...rows, ["", "", "   "]]);
    assert.deepEqual(stats, { publishedCount: 4, totalCount: 6 });
  });

  it("reads Category and Tags by header name regardless of column position", () => {
    const shuffledHeaders = [
      "Link to file",
      "Tags",
      "Status",
      "Name",
      "Category",
      "Format",
      "ID",
      "Description",
      "Last updated",
    ];
    const rows: string[][] = [
      shuffledHeaders,
      [
        "https://drive.google.com/file/d/9ZzYyXxWwVvUuTtSsRrQq/view",
        "sd-wan, failover",
        "Published",
        "SD-WAN Failover Brief",
        "Product Guides",
        "Infographic",
        "RES-SHUF",
        "Visual failover architecture.",
        "11-Dec-2026",
      ],
    ];

    const [candidate] = parseSheetRows(rows);
    assert.ok(candidate);
    assert.equal(candidate.item.id, "RES-SHUF");
    assert.equal(candidate.item.category, "Product Guides");
    assert.deepEqual(candidate.item.tags, ["sd-wan", "failover"]);
    assert.equal(candidate.item.format, "Infographic");
  });

  it("never returns internal tracker columns and exposes only the 10 allowed fields", () => {
    const rows: string[][] = [
      TRACKER_HEADERS,
      [
        "RES-10",
        "NOC Escalation Runbook",
        "Incident triage steps.",
        "Network Operations",
        "noc, incident",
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
        "Product Guides",
        "",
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
        "Product Guides",
        "",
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
        "Product Guides",
        "",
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
        "<em>Product Guides</em>",
        "<b>fiber</b>, \u0000sla",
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
    assert.equal(candidates[0].item.category, "Product Guides");
    assert.deepEqual(candidates[0].item.tags, ["fiber", "sla"]);
    assert.equal(candidates[0].item.audience, "All Staff");
    // Invalid Thumbnail column URL is dropped to null
    assert.equal(candidates[0].item.thumbnailUrl, null);
  });

  it("parses and formats dates like '06-Dec-2026' and extracts Drive/YouTube IDs", () => {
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

describe("Lists tab category ordering, grouping, fallback, and cross-category filtering", () => {
  it("reads category names and display order from the Lists tab without hard-coding", () => {
    const listsRows: string[][] = [
      ["Format", "Status", "Category", "Order"],
      ["PDF", "Published", "Sales Enablement", "3"],
      ["Video", "Draft", "Onboarding", "1"],
      ["PPT", "Review", "Network Operations", "2"],
      ["", "", "Compliance & Policy", ""],
    ];

    const categories = parseCategoryListRows(listsRows);
    assert.deepEqual(categories, [
      { name: "Onboarding", order: 1 },
      { name: "Network Operations", order: 2 },
      { name: "Sales Enablement", order: 3 },
      { name: "Compliance & Policy", order: 4 },
    ]);
  });

  it("supports 'Display Order' / 'Category Order' headers and prefers the order column paired with Category", () => {
    const listsRows: string[][] = [
      ["Format", "Order", "Category", "Category Order"],
      ["PDF", "10", "Service Delivery", "20"],
      ["Video", "1", "Customer Stories", "5"],
    ];

    const categories = parseCategoryListRows(listsRows);
    assert.deepEqual(categories, [
      { name: "Customer Stories", order: 5 },
      { name: "Service Delivery", order: 20 },
    ]);
  });

  it("groups by category in Lists tab order, hides empty categories, and sorts newest-first per section", () => {
    const categories: LibraryCategory[] = [
      { name: "Sales Enablement", order: 3 },
      { name: "Onboarding", order: 1 },
      { name: "Empty Category", order: 2 },
    ];

    const items: LibraryItem[] = [
      makeItem({ id: "S1", name: "Pitch Deck", category: "Sales Enablement", lastUpdated: "2026-12-01" }),
      makeItem({ id: "O1", name: "Day 1 Checklist", category: "onboarding", lastUpdated: "2026-12-02" }),
      makeItem({ id: "O2", name: "Portal Tour", category: "Onboarding", lastUpdated: "2026-12-10" }),
      makeItem({ id: "O3", name: "Security Basics", category: "Onboarding", lastUpdated: "2026-12-07" }),
      makeItem({ id: "O4", name: "IT Setup", category: "Onboarding", lastUpdated: "2026-12-05" }),
      makeItem({ id: "O5", name: "Culture Guide", category: "Onboarding", lastUpdated: "2026-12-09" }),
    ];

    const sections = groupLibraryItemsByCategory(items, categories);

    // Ordered by Lists tab (Onboarding=1, Sales Enablement=3); Empty Category=2 is hidden
    assert.deepEqual(
      sections.map((s) => s.category),
      ["Onboarding", "Sales Enablement"]
    );
    assert.equal(sections.some((s) => s.category === "Empty Category"), false);

    // Onboarding items sorted newest-first so top 4 are the 4 newest
    assert.deepEqual(
      sections[0].items.slice(0, 4).map((i) => i.id),
      ["O2", "O5", "O3", "O4"]
    );
  });

  it("places items with a missing or unknown category into a final 'More resources' section", () => {
    const categories: LibraryCategory[] = [
      { name: "Onboarding", order: 1 },
      { name: "Product Guides", order: 2 },
    ];

    const items: LibraryItem[] = [
      makeItem({ id: "UNK-1", name: "Legacy Runbook", category: "Unlisted Team", lastUpdated: "2026-12-08" }),
      makeItem({ id: "MISS-1", name: "Orphaned Cached Doc", category: "", lastUpdated: "2026-12-11" }),
      makeItem({ id: "KNOWN-1", name: "Welcome Guide", category: "Onboarding", lastUpdated: "2026-12-06" }),
    ];

    const sections = groupLibraryItemsByCategory(items, categories);
    assert.deepEqual(
      sections.map((s) => s.category),
      ["Onboarding", MORE_RESOURCES_CATEGORY]
    );
    assert.equal(sections[1].isFallback, true);
    assert.deepEqual(
      sections[1].items.map((i) => i.id),
      ["MISS-1", "UNK-1"]
    );
  });

  it("applies format filter across all categories and hides categories with no matching cards", () => {
    const categories: LibraryCategory[] = [
      { name: "Onboarding", order: 1 },
      { name: "Product Guides", order: 2 },
      { name: "Sales Enablement", order: 3 },
    ];

    const items: LibraryItem[] = [
      makeItem({ id: "ON-PDF", category: "Onboarding", format: "PDF", lastUpdated: "2026-12-09" }),
      makeItem({ id: "ON-VID", category: "Onboarding", format: "Video", lastUpdated: "2026-12-10" }),
      makeItem({ id: "PG-PPT", category: "Product Guides", format: "PPT", lastUpdated: "2026-12-08" }),
      makeItem({ id: "SE-PDF", category: "Sales Enablement", format: "PDF", lastUpdated: "2026-12-07" }),
      makeItem({ id: "UNK-PDF", category: "Other Stuff", format: "PDF", lastUpdated: "2026-12-06" }),
    ];

    const pdfItems = filterLibraryItems(items, { format: "PDF" });
    const pdfSections = groupLibraryItemsByCategory(pdfItems, categories);

    // Product Guides has only a PPT so it is hidden; PDF applies across Onboarding, Sales Enablement, and More resources
    assert.deepEqual(
      pdfSections.map((s) => s.category),
      ["Onboarding", "Sales Enablement", MORE_RESOURCES_CATEGORY]
    );
    assert.deepEqual(
      pdfSections.map((s) => s.items.map((i) => i.id)),
      [["ON-PDF"], ["SE-PDF"], ["UNK-PDF"]]
    );

    // Switching back to "All" restores all categories with published items
    const allSections = groupLibraryItemsByCategory(
      filterLibraryItems(items, { format: "All" }),
      categories
    );
    assert.deepEqual(
      allSections.map((s) => s.category),
      ["Onboarding", "Product Guides", "Sales Enablement", MORE_RESOURCES_CATEGORY]
    );
  });

  it("filters by search query matching name, description, category, and tags", () => {
    const items: LibraryItem[] = [
      makeItem({
        id: "A",
        name: "Enterprise Fiber Playbook",
        description: "Provisioning steps for business links.",
        category: "Network Operations",
        tags: ["fttx", "sla"],
        format: "PDF",
      }),
      makeItem({
        id: "B",
        name: "Customer Pitch Deck",
        description: "Covers managed Wi-Fi and failover.",
        category: "Sales Enablement",
        tags: ["wireless", "q4"],
        format: "PPT",
      }),
    ];

    // Match by name
    assert.deepEqual(
      filterLibraryItems(items, { query: "playbook" }).map((i) => i.id),
      ["A"]
    );
    // Match by description
    assert.deepEqual(
      filterLibraryItems(items, { query: "failover" }).map((i) => i.id),
      ["B"]
    );
    // Match by category
    assert.deepEqual(
      filterLibraryItems(items, { query: "sales enablement" }).map((i) => i.id),
      ["B"]
    );
    // Match by tags
    assert.deepEqual(
      filterLibraryItems(items, { query: "fttx" }).map((i) => i.id),
      ["A"]
    );
    // Combined search + format filter
    assert.deepEqual(
      filterLibraryItems(items, { format: "PDF", query: "wireless" }),
      []
    );
    assert.deepEqual(
      filterLibraryItems(items, { format: "PPT", query: "wireless" }).map((i) => i.id),
      ["B"]
    );
  });

  it("builds visible Category chips from Lists order and filters the flat list by category chip (including More resources)", () => {
    const categories: LibraryCategory[] = [
      { name: "Sales Enablement", order: 3 },
      { name: "Onboarding", order: 1 },
      { name: "Empty Category", order: 2 },
    ];

    const items: LibraryItem[] = [
      makeItem({ id: "ON-1", name: "Welcome Pack", category: "onboarding", tags: ["day1"] }),
      makeItem({ id: "SE-1", name: "Wi-Fi Pitch", category: "Sales Enablement", tags: ["wifi"] }),
      makeItem({ id: "UNK-1", name: "Legacy Guide", category: "Other Team", tags: ["archive"] }),
      makeItem({ id: "MISS-1", name: "No Category Item", category: "", tags: ["misc"] }),
    ];

    // Chips follow Lists order, omit empty categories, and put "More resources" last
    assert.deepEqual(getVisibleCategoryNames(items, categories), [
      "Onboarding",
      "Sales Enablement",
      MORE_RESOURCES_CATEGORY,
    ]);

    assert.equal(resolveItemCategory(items[0], categories), "Onboarding");
    assert.equal(resolveItemCategory(items[2], categories), MORE_RESOURCES_CATEGORY);
    assert.equal(resolveItemCategory(items[3], categories), MORE_RESOURCES_CATEGORY);

    // Filter by a Lists category chip
    assert.deepEqual(
      filterLibraryItems(items, { category: "Onboarding", categories }).map((i) => i.id),
      ["ON-1"]
    );

    // Filter by "More resources" chip catches both unknown and missing categories
    assert.deepEqual(
      filterLibraryItems(items, {
        category: MORE_RESOURCES_CATEGORY,
        categories,
      }).map((i) => i.id),
      ["UNK-1", "MISS-1"]
    );

    // Combined category chip + search query
    assert.deepEqual(
      filterLibraryItems(items, {
        category: MORE_RESOURCES_CATEGORY,
        categories,
        query: "archive",
      }).map((i) => i.id),
      ["UNK-1"]
    );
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
        "Network Operations",
        "architecture",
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
        "Onboarding",
        "training",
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
        "Network Operations",
        "noc, video",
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
  it("falls back to last cached items and categories and hides raw error details when upstream fails", async () => {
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
      category: "Onboarding",
      tags: ["cached"],
      format: "PDF",
      audience: "Staff",
      link: "https://drive.google.com/file/d/7AbCdEfGhIjKlMnOpQrStUv/view",
      lastUpdated: "2026-12-06",
      thumbnailUrl: null,
    };
    const sampleCategories: LibraryCategory[] = [
      { name: "Onboarding", order: 1 },
    ];

    const healthyAdapter: LibraryAdapter = {
      async getLibraryData() {
        return { items: [sampleItem], categories: sampleCategories };
      },
    };

    const ok = await loadLibraryItemsFromAdapter(healthyAdapter, snapshotStore);
    assert.equal(ok.error, false);
    assert.equal(ok.stale, false);
    assert.equal(ok.items.length, 1);
    assert.deepEqual(ok.categories, sampleCategories);

    const brokenAdapter: LibraryAdapter = {
      async getLibraryData() {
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
      assert.deepEqual(fallback.categories, sampleCategories);
      assert.equal(
        JSON.stringify(fallback).includes("SECRET_INTERNAL_STACK_TRACE_12345"),
        false
      );
    } finally {
      console.error = originalConsoleError;
    }
  });
});
