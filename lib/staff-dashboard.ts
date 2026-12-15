import "server-only";
import { staffDashboard } from "@/lib/content";
import { getLibraryItems, type LibraryResult } from "@/lib/library";
import { createClient } from "@/lib/supabase/server";

export const LAGOS_TIME_ZONE = "Africa/Lagos";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const NON_ARCHIVED_FILTER = "status.is.null,status.neq.archived";

export type DashboardDepartmentDoc = {
  id: string;
  title: string;
};

export type DashboardDepartment = {
  id: string;
  name: string;
  documentCount: number | null;
  recentDocuments: DashboardDepartmentDoc[];
};

export type DashboardRecentDocument = {
  id: string;
  title: string;
  departmentName: string | null;
  updatedAt: string | null;
};

export type StaffDashboardData = {
  documentsCount: number | null;
  updatedThisWeekCount: number | null;
  reviewsDueCount: number | null;
  publishedPercent: number | null;
  departments: DashboardDepartment[];
  departmentsError: boolean;
  recentDocuments: DashboardRecentDocument[];
  recentDocumentsError: boolean;
  libraryResult: LibraryResult;
};

/**
 * Formats a person's first name in proper title case (e.g. "oluyemi" -> "Oluyemi").
 * Falls back to the email local part when full_name is missing.
 */
export function formatFirstName(
  fullName: string | null,
  email: string
): string {
  const trimmedName = fullName?.trim();
  let token = "";

  if (trimmedName) {
    token = trimmedName.split(/\s+/)[0] ?? "";
  } else {
    const localPart = email.split("@")[0]?.trim() ?? "";
    token = localPart.split(/[._-]+/).find(Boolean) ?? localPart;
  }

  if (!token) return "";

  return token
    .toLowerCase()
    .replace(
      /(^|['-])(\p{L})/gu,
      (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`
    );
}

/**
 * Returns the greeting prefix ("Good morning" / "Good afternoon" / "Good evening")
 * using the Africa/Lagos time zone.
 */
export function getLagosGreeting(now: Date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    hour12: false,
    timeZone: LAGOS_TIME_ZONE,
  }).format(now);
  const hour = Number(hourStr);

  if (hour < 12) return staffDashboard.greetings.morning;
  if (hour < 17) return staffDashboard.greetings.afternoon;
  return staffDashboard.greetings.evening;
}

/**
 * Formats today's date in Africa/Lagos time, e.g. "Tuesday 16 December 2026".
 */
export function formatLagosLongDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: LAGOS_TIME_ZONE,
  }).formatToParts(date);

  const byType = new Map(parts.map((p) => [p.type, p.value]));
  const weekday = byType.get("weekday") ?? "";
  const day = byType.get("day") ?? "";
  const month = byType.get("month") ?? "";
  const year = byType.get("year") ?? "";

  return [weekday, day, month, year].filter(Boolean).join(" ");
}

/**
 * Formats an ISO timestamp or date string in Africa/Lagos time as "dd Mon yyyy"
 * (e.g. "06 Dec 2026").
 */
export function formatLagosShortDate(
  value: string | null | undefined
): string {
  if (!value) return staffDashboard.fallbackValue;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return staffDashboard.fallbackValue;

  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: LAGOS_TIME_ZONE,
  }).formatToParts(date);

  const byType = new Map(parts.map((p) => [p.type, p.value]));
  const day = byType.get("day") ?? "";
  const month = byType.get("month") ?? "";
  const year = byType.get("year") ?? "";

  const formatted = [day, month, year].filter(Boolean).join(" ");
  return formatted || staffDashboard.fallbackValue;
}

/**
 * Computes end-of-day (23:59:59.999) N calendar days from today in Africa/Lagos
 * (fixed UTC+1, no DST), returned as an ISO string compatible with both `date`
 * and `timestamptz` columns.
 */
function getLagosEndOfDayPlusDaysIso(now: Date, days: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: LAGOS_TIME_ZONE,
  }).formatToParts(now);

  const byType = new Map(parts.map((p) => [p.type, p.value]));
  const year = Number(byType.get("year"));
  const month = Number(byType.get("month"));
  const day = Number(byType.get("day"));

  // 23:59:59.999 WAT (UTC+1) == 22:59:59.999 UTC on the same calendar date
  return new Date(Date.UTC(year, month - 1, day + days, 22, 59, 59, 999)).toISOString();
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

function computePublishedPercent(libraryResult: LibraryResult): number | null {
  const stats = libraryResult.stats;
  if (!stats) return null;
  if (stats.totalCount <= 0) {
    return libraryResult.error ? null : 0;
  }
  const pct = Math.round((stats.publishedCount / stats.totalCount) * 100);
  return Math.max(0, Math.min(100, pct));
}

type RawRecentDocRow = {
  id: string;
  title?: string | null;
  updated_at?: string | null;
  department?: { name?: string | null } | { name?: string | null }[] | null;
};

type RawDeptDocRow = {
  id: string;
  title?: string | null;
  department_id?: string | null;
};

/**
 * Loads all Staff Home dashboard metrics, department counts, recent documents,
 * and Resource Library data in parallel using the RLS-enforced server client.
 */
export async function loadStaffDashboardData(
  now: Date = new Date()
): Promise<StaffDashboardData> {
  const supabase = await createClient();

  const sevenDaysAgoIso = new Date(now.getTime() - SEVEN_DAYS_MS).toISOString();
  const thirtyDaysFromTodayIso = getLagosEndOfDayPlusDaysIso(now, 30);

  const [
    documentsCountRes,
    updatedCountRes,
    reviewsDueCountRes,
    departmentsRes,
    recentDocsRes,
    deptDocsRes,
    libraryResult,
  ] = await Promise.all([
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .or(NON_ARCHIVED_FILTER),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .gte("updated_at", sevenDaysAgoIso),
    supabase
      .from("documents")
      .select("id", { count: "exact", head: true })
      .or(NON_ARCHIVED_FILTER)
      .not("next_review_at", "is", null)
      .lte("next_review_at", thirtyDaysFromTodayIso),
    supabase
      .from("departments")
      .select("id, name")
      .order("name", { ascending: true }),
    supabase
      .from("documents")
      .select("id, title, updated_at, department:departments(name)")
      .or(NON_ARCHIVED_FILTER)
      .order("updated_at", { ascending: false, nullsFirst: false })
      .limit(5),
    supabase
      .from("documents")
      .select("id, title, department_id")
      .or(NON_ARCHIVED_FILTER)
      .not("department_id", "is", null)
      .order("updated_at", { ascending: false, nullsFirst: false }),
    getLibraryItems().catch((err): LibraryResult => {
      console.error("[staff-dashboard] Failed to load Resource Library:", err);
      return {
        items: [],
        categories: [],
        stats: null,
        stale: false,
        error: true,
        fetchedAt: null,
      };
    }),
  ]);

  if (documentsCountRes.error) {
    console.error(
      "[staff-dashboard] Failed to count documents:",
      documentsCountRes.error.message
    );
  }
  if (updatedCountRes.error) {
    console.error(
      "[staff-dashboard] Failed to count recently updated documents:",
      updatedCountRes.error.message
    );
  }
  if (reviewsDueCountRes.error) {
    console.error(
      "[staff-dashboard] Failed to count reviews due:",
      reviewsDueCountRes.error.message
    );
  }
  if (departmentsRes.error) {
    console.error(
      "[staff-dashboard] Failed to load departments:",
      departmentsRes.error.message
    );
  }
  if (recentDocsRes.error) {
    console.error(
      "[staff-dashboard] Failed to load recent documents:",
      recentDocsRes.error.message
    );
  }
  if (deptDocsRes.error) {
    console.error(
      "[staff-dashboard] Failed to load department recent documents:",
      deptDocsRes.error.message
    );
  }

  const recentByDept = new Map<string, DashboardDepartmentDoc[]>();
  if (!deptDocsRes.error) {
    for (const row of (deptDocsRes.data ?? []) as RawDeptDocRow[]) {
      if (!row.department_id) continue;
      const deptId = String(row.department_id);
      const list = recentByDept.get(deptId) ?? [];
      if (list.length >= 3) continue;
      list.push({
        id: String(row.id),
        title:
          row.title?.trim() || staffDashboard.recentlyUpdated.untitledDocument,
      });
      recentByDept.set(deptId, list);
    }
  }

  const rawDepartments = departmentsRes.error
    ? []
    : ((departmentsRes.data ?? []) as Array<{ id: string; name: string }>);

  const departments: DashboardDepartment[] =
    rawDepartments.length > 0
      ? await Promise.all(
          rawDepartments.map(async (dept) => {
            const countRes = await supabase
              .from("documents")
              .select("id", { count: "exact", head: true })
              .eq("department_id", dept.id)
              .or(NON_ARCHIVED_FILTER);

            if (countRes.error) {
              console.error(
                `[staff-dashboard] Failed to count documents for department ${dept.id}:`,
                countRes.error.message
              );
            }

            const deptId = String(dept.id);
            return {
              id: deptId,
              name: String(dept.name),
              documentCount: countRes.error ? null : (countRes.count ?? 0),
              recentDocuments: recentByDept.get(deptId) ?? [],
            };
          })
        )
      : [];

  const recentDocuments: DashboardRecentDocument[] = recentDocsRes.error
    ? []
    : ((recentDocsRes.data ?? []) as RawRecentDocRow[]).map((row) => {
        const dept = unwrapSingle(row.department);
        return {
          id: String(row.id),
          title: row.title?.trim() || staffDashboard.recentlyUpdated.untitledDocument,
          departmentName: dept?.name?.trim() || null,
          updatedAt: row.updated_at ?? null,
        };
      });

  return {
    documentsCount: documentsCountRes.error
      ? null
      : (documentsCountRes.count ?? 0),
    updatedThisWeekCount: updatedCountRes.error
      ? null
      : (updatedCountRes.count ?? 0),
    reviewsDueCount: reviewsDueCountRes.error
      ? null
      : (reviewsDueCountRes.count ?? 0),
    publishedPercent: computePublishedPercent(libraryResult),
    departments,
    departmentsError: Boolean(departmentsRes.error),
    recentDocuments,
    recentDocumentsError: Boolean(recentDocsRes.error),
    libraryResult,
  };
}
