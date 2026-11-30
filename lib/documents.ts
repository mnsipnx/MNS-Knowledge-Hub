import "server-only";
import { createClient } from "@/lib/supabase/server";

export type DocumentQueryParams = {
  folder?: string;
  q?: string;
  dept?: string;
  type?: string;
  status?: string;
  year?: string;
  service?: string;
  platform?: string;
  view?: "recent" | "review";
  doc?: string;
};

export type FolderItem = {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number | null;
};

export type DepartmentItem = {
  id: string;
  name: string;
};

export type DocumentRecord = {
  id: string;
  title: string;
  description: string | null;
  folder_id: string | null;
  folder_name: string | null;
  department_id: string | null;
  department_name: string | null;
  owner_name: string | null;
  audience: string | string[] | null;
  drive_url: string | null;
  status: string | null;
  version: string | null;
  doc_type: string | null;
  year: number | null;
  service: string | null;
  platform: string | null;
  reviewed_at: string | null;
  next_review_at: string | null;
  updated_at: string | null;
  tags: string[];
};

export type DocumentFilterOptions = {
  departments: DepartmentItem[];
  services: string[];
  types: string[];
  platforms: string[];
  years: number[];
  statuses: string[];
};

export type DocumentsPageData = {
  folders: FolderItem[];
  documents: DocumentRecord[];
  selectedDoc: DocumentRecord | null;
  selectedFolder: FolderItem | null;
  parentFolder: FolderItem | null;
  filterOptions: DocumentFilterOptions;
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SAFE_ID_RE = /^[\w-]+$/;

function firstParam(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

export function parseDocumentParams(
  raw: Record<string, string | string[] | undefined>
): DocumentQueryParams {
  const viewRaw = firstParam(raw.view);
  const view = viewRaw === "recent" || viewRaw === "review" ? viewRaw : undefined;

  return {
    folder: firstParam(raw.folder),
    q: firstParam(raw.q),
    dept: firstParam(raw.dept),
    type: firstParam(raw.type),
    status: firstParam(raw.status),
    year: firstParam(raw.year),
    service: firstParam(raw.service),
    platform: firstParam(raw.platform),
    view,
    doc: firstParam(raw.doc),
  };
}

// Remove PostgREST filter operators, quotes, wildcards and control chars before filtering.
export function sanitiseSearch(raw: string): string {
  return raw
    .replace(/[\x00-\x1f\\,%_*()'"`]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function buildDocumentsHref(
  base: DocumentQueryParams,
  updates: Partial<Record<keyof DocumentQueryParams, string | undefined>>
): string {
  const merged: DocumentQueryParams = { ...base, ...updates } as DocumentQueryParams;
  const sp = new URLSearchParams();
  const keys: (keyof DocumentQueryParams)[] = [
    "folder",
    "view",
    "q",
    "dept",
    "service",
    "type",
    "platform",
    "year",
    "status",
    "doc",
  ];
  for (const key of keys) {
    const val = merged[key];
    if (val) sp.set(key, val);
  }
  const qs = sp.toString();
  return qs ? `/staff/documents?${qs}` : "/staff/documents";
}

export function safeDriveUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith("https://")) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function formatVersion(version: string | null | undefined): string {
  if (!version) return "—";
  const v = version.trim();
  if (!v) return "—";
  return /^v/i.test(v) ? v : `v${v}`;
}

export function formatShortDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatAudienceChip(
  audience: string | string[] | null | undefined
): string | null {
  if (!audience) return null;
  if (Array.isArray(audience)) {
    const items = audience.map((a) => a.trim().toLowerCase()).filter(Boolean);
    if (items.length === 0) return null;
    if (items.length === 1 && items[0] === "staff") return "Staff only";
    return items
      .map((item) => item.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()))
      .join(" · ");
  }
  const single = audience.trim().toLowerCase();
  if (!single) return null;
  if (single === "staff") return "Staff only";
  return single.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

type RawDocumentRow = {
  id: string;
  title?: string | null;
  description?: string | null;
  folder_id?: string | null;
  department_id?: string | null;
  audience?: string | string[] | null;
  drive_url?: string | null;
  status?: string | null;
  version?: string | null;
  doc_type?: string | null;
  year?: number | null;
  service?: string | null;
  platform?: string | null;
  reviewed_at?: string | null;
  next_review_at?: string | null;
  updated_at?: string | null;
  owner?: { full_name?: string | null; email?: string | null } | { full_name?: string | null; email?: string | null }[] | null;
  department?: { id: string; name: string } | { id: string; name: string }[] | null;
  folder?: { id: string; name: string; parent_id?: string | null } | { id: string; name: string; parent_id?: string | null }[] | null;
  document_tags?: Array<{
    tag?: { id: string; name: string } | { id: string; name: string }[] | null;
  }> | null;
};

function mapDocumentRow(row: RawDocumentRow): DocumentRecord {
  const owner = unwrapSingle(row.owner);
  const dept = unwrapSingle(row.department);
  const folder = unwrapSingle(row.folder);
  const tags: string[] = [];
  if (Array.isArray(row.document_tags)) {
    for (const dt of row.document_tags) {
      const tag = unwrapSingle(dt?.tag);
      if (tag?.name && !tags.includes(tag.name)) {
        tags.push(tag.name);
      }
    }
  }

  return {
    id: String(row.id),
    title: row.title?.trim() || "Untitled document",
    description: row.description ?? null,
    folder_id: row.folder_id ?? null,
    folder_name: folder?.name ?? null,
    department_id: row.department_id ?? null,
    department_name: dept?.name ?? null,
    owner_name: owner?.full_name?.trim() || owner?.email?.trim() || null,
    audience: row.audience ?? null,
    drive_url: row.drive_url ?? null,
    status: row.status ?? null,
    version: row.version ?? null,
    doc_type: row.doc_type ?? null,
    year: typeof row.year === "number" ? row.year : null,
    service: row.service ?? null,
    platform: row.platform ?? null,
    reviewed_at: row.reviewed_at ?? null,
    next_review_at: row.next_review_at ?? null,
    updated_at: row.updated_at ?? null,
    tags,
  };
}

function uniqueSorted(values: Array<string | null | undefined>, include?: string): string[] {
  const set = new Set<string>();
  for (const v of values) {
    const trimmed = v?.trim();
    if (trimmed) set.add(trimmed);
  }
  if (include?.trim()) set.add(include.trim());
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function uniqueYears(values: Array<number | null | undefined>, include?: string): number[] {
  const set = new Set<number>();
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v)) set.add(v);
  }
  if (include && /^\d{4}$/.test(include)) {
    set.add(Number(include));
  }
  return Array.from(set).sort((a, b) => b - a);
}

export async function loadDocumentsPageData(
  params: DocumentQueryParams
): Promise<DocumentsPageData> {
  const supabase = await createClient();

  const [foldersRes, departmentsRes, facetsRes] = await Promise.all([
    supabase.from("folders").select("*"),
    supabase.from("departments").select("id, name").order("name", { ascending: true }),
    supabase.from("documents").select("doc_type, status, year, service, platform"),
  ]);

  if (foldersRes.error) console.error("Failed to load folders:", foldersRes.error.message);
  if (departmentsRes.error) {
    console.error("Failed to load departments:", departmentsRes.error.message);
  }
  if (facetsRes.error) {
    console.error("Failed to load document filter facets:", facetsRes.error.message);
  }

  const folders: FolderItem[] = ((foldersRes.data ?? []) as Array<Record<string, unknown>>)
    .map((f) => ({
      id: String(f.id),
      name: String(f.name ?? ""),
      parent_id: f.parent_id ? String(f.parent_id) : null,
      sort_order: typeof f.sort_order === "number" ? f.sort_order : null,
    }))
    .sort((a, b) => {
      const orderDiff = (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER);
      return orderDiff !== 0 ? orderDiff : a.name.localeCompare(b.name);
    });

  const departments: DepartmentItem[] = (departmentsRes.data ?? []).map((d) => ({
    id: String(d.id),
    name: String(d.name),
  }));

  const facetRows = (facetsRes.data ?? []) as Array<{
    doc_type?: string | null;
    status?: string | null;
    year?: number | null;
    service?: string | null;
    platform?: string | null;
  }>;

  const filterOptions: DocumentFilterOptions = {
    departments,
    services: uniqueSorted(facetRows.map((r) => r.service), params.service),
    types: uniqueSorted(facetRows.map((r) => r.doc_type), params.type),
    platforms: uniqueSorted(facetRows.map((r) => r.platform), params.platform),
    years: uniqueYears(facetRows.map((r) => r.year), params.year),
    statuses: uniqueSorted(facetRows.map((r) => r.status), params.status),
  };

  const folderById = new Map(folders.map((f) => [f.id, f]));
  const selectedFolder = params.folder ? (folderById.get(params.folder) ?? null) : null;
  const parentFolder =
    selectedFolder?.parent_id ? (folderById.get(selectedFolder.parent_id) ?? null) : null;

  // If a raw search string contains only stripped metacharacters, return no matches safely.
  const safeQ = params.q ? sanitiseSearch(params.q) : "";
  if (params.q && !safeQ) {
    return {
      folders,
      documents: [],
      selectedDoc: null,
      selectedFolder,
      parentFolder,
      filterOptions,
    };
  }

  let tagDocIds: string[] = [];
  if (safeQ) {
    const { data: matchingTags, error: tagsError } = await supabase
      .from("tags")
      .select("id")
      .ilike("name", `%${safeQ}%`);

    if (tagsError) {
      console.error("Failed to search tags:", tagsError.message);
    } else if (matchingTags && matchingTags.length > 0) {
      const tagIds = matchingTags.map((t) => String(t.id));
      const { data: links, error: linksError } = await supabase
        .from("document_tags")
        .select("document_id")
        .in("tag_id", tagIds);

      if (linksError) {
        console.error("Failed to load document_tags:", linksError.message);
      } else {
        tagDocIds = Array.from(
          new Set(
            (links ?? [])
              .map((l) => String(l.document_id))
              .filter((id) => SAFE_ID_RE.test(id))
          )
        );
      }
    }
  }

  let query = supabase
    .from("documents")
    .select(
      "*, owner:profiles!owner_id(full_name, email), department:departments(id, name), folder:folders(id, name, parent_id), document_tags(tag:tags(id, name))"
    );

  if (selectedFolder) {
    if (!selectedFolder.parent_id) {
      const childIds = folders
        .filter((f) => f.parent_id === selectedFolder.id)
        .map((f) => f.id);
      query = query.in("folder_id", [selectedFolder.id, ...childIds]);
    } else {
      query = query.eq("folder_id", selectedFolder.id);
    }
  }

  if (params.dept) {
    const matchedDept = departments.find((d) => d.id === params.dept);
    if (matchedDept) {
      query = query.eq("department_id", matchedDept.id);
    } else {
      return {
        folders,
        documents: [],
        selectedDoc: null,
        selectedFolder,
        parentFolder,
        filterOptions,
      };
    }
  }

  if (params.type) query = query.eq("doc_type", params.type);
  if (params.status) query = query.eq("status", params.status);
  if (params.service) query = query.eq("service", params.service);
  if (params.platform) query = query.eq("platform", params.platform);
  if (params.year) {
    if (/^\d{4}$/.test(params.year)) {
      query = query.eq("year", Number(params.year));
    } else {
      return {
        folders,
        documents: [],
        selectedDoc: null,
        selectedFolder,
        parentFolder,
        filterOptions,
      };
    }
  }

  const now = Date.now();
  if (params.view === "recent") {
    const sinceIso = new Date(now - THIRTY_DAYS_MS).toISOString();
    query = query.gte("updated_at", sinceIso);
  } else if (params.view === "review") {
    const untilIso = new Date(now + THIRTY_DAYS_MS).toISOString();
    query = query.not("next_review_at", "is", null).lte("next_review_at", untilIso);
  }

  if (safeQ) {
    const pattern = `"%${safeQ}%"`;
    const orFilters = [`title.ilike.${pattern}`, `description.ilike.${pattern}`];
    if (tagDocIds.length > 0) {
      orFilters.push(`id.in.(${tagDocIds.join(",")})`);
    }
    query = query.or(orFilters.join(","));
  }

  query = query.order("updated_at", { ascending: false, nullsFirst: false });

  const { data: rawDocs, error: docsError } = await query;
  if (docsError) {
    console.error("Failed to load documents:", docsError.message);
  }

  const documents = ((rawDocs ?? []) as RawDocumentRow[]).map(mapDocumentRow);
  const selectedDoc =
    (params.doc ? documents.find((d) => d.id === params.doc) : undefined) ??
    documents[0] ??
    null;

  return {
    folders,
    documents,
    selectedDoc,
    selectedFolder,
    parentFolder,
    filterOptions,
  };
}
