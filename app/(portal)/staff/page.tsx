import type { Metadata } from "next";
import Link from "next/link";
import PortalShell, { STAFF_NAV } from "@/components/PortalShell";
import DepartmentsNetworkMap from "@/components/DepartmentsNetworkMap";
import ResourceLibrarySection from "@/components/ResourceLibrarySection";
import StaffMetricTiles from "@/components/StaffMetricTiles";
import { requireRole } from "@/lib/auth";
import { staffDashboard } from "@/lib/content";
import {
  formatFirstName,
  formatLagosLongDate,
  formatLagosShortDate,
  getLagosGreeting,
  loadStaffDashboardData,
} from "@/lib/staff-dashboard";
import { card } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Home | Staff | MNS",
};

const linkTileFocus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red";

function BannerNetworkPattern() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 220"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-[460px] max-w-[75%] text-white/[0.06]"
    >
      {/* Subtle connecting lines */}
      <g stroke="currentColor" strokeWidth="1.2">
        <line x1="58" y1="42" x2="146" y2="88" />
        <line x1="146" y1="88" x2="246" y2="48" />
        <line x1="146" y1="88" x2="224" y2="146" />
        <line x1="246" y1="48" x2="348" y2="92" />
        <line x1="246" y1="48" x2="224" y2="146" />
        <line x1="224" y1="146" x2="348" y2="92" />
        <line x1="348" y1="92" x2="424" y2="40" />
        <line x1="348" y1="92" x2="412" y2="162" />
        <line x1="224" y1="146" x2="312" y2="192" />
        <line x1="312" y1="192" x2="412" y2="162" />
        <line x1="94" y1="168" x2="146" y2="88" />
        <line x1="94" y1="168" x2="224" y2="146" />
      </g>

      {/* Faint outer hub halos */}
      <g stroke="currentColor" strokeWidth="1">
        <circle cx="146" cy="88" r="11" />
        <circle cx="348" cy="92" r="14" />
        <circle cx="224" cy="146" r="10" />
      </g>

      {/* Network nodes */}
      <g fill="currentColor">
        <circle cx="58" cy="42" r="3" />
        <circle cx="146" cy="88" r="4" />
        <circle cx="246" cy="48" r="3.5" />
        <circle cx="224" cy="146" r="3.5" />
        <circle cx="348" cy="92" r="4.5" />
        <circle cx="424" cy="40" r="3" />
        <circle cx="412" cy="162" r="3.5" />
        <circle cx="312" cy="192" r="3" />
        <circle cx="94" cy="168" r="3" />
      </g>
    </svg>
  );
}

export default async function StaffPage() {
  const profile = await requireRole(["staff"]);
  const now = new Date();
  const dashboard = await loadStaffDashboardData(now);

  const greeting = getLagosGreeting(now);
  const firstName = formatFirstName(profile.full_name, profile.email);
  const todayLabel = formatLagosLongDate(now);
  const greetingText = firstName ? `${greeting}, ${firstName}` : greeting;

  const metaParts: string[] = [];
  if (profile.organization_name) {
    metaParts.push(
      `${staffDashboard.organisationLabel}: ${profile.organization_name}`
    );
  }
  if (profile.department) {
    metaParts.push(`${staffDashboard.departmentLabel}: ${profile.department}`);
  }

  return (
    <PortalShell
      view="Staff view"
      nav={STAFF_NAV}
      activeNav="Home"
      profile={profile}
      mainClassName="w-full pb-12"
    >
      {/* 1. Full-width charcoal greeting banner */}
      <section
        aria-labelledby="staff-greeting-heading"
        className="relative overflow-hidden bg-ink"
      >
        <BannerNetworkPattern />

        <div className="relative mx-auto flex min-h-[200px] max-w-6xl flex-col justify-center px-6 pt-8 pb-16">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <h1
              id="staff-greeting-heading"
              className="font-heading text-[26px] font-bold leading-tight text-white sm:text-[28px]"
            >
              {greetingText}
            </h1>
            <p className="shrink-0 font-sans text-sm font-semibold text-white/70">
              {todayLabel}
            </p>
          </div>

          {metaParts.length > 0 && (
            <p className="mt-2 font-sans text-sm text-white/65">
              {metaParts.join(" · ")}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6">
        {/* 2. Four KPI tiles overlapping the banner bottom by 40px */}
        <StaffMetricTiles
          documentsCount={dashboard.documentsCount}
          updatedThisWeekCount={dashboard.updatedThisWeekCount}
          reviewsDueCount={dashboard.reviewsDueCount}
          publishedPercent={dashboard.publishedPercent}
          publishedCount={dashboard.libraryResult.stats?.publishedCount ?? null}
          totalMaterialsCount={dashboard.libraryResult.stats?.totalCount ?? null}
        />

        {/* 3. Existing Resource Library section (full width, reuses single fetch) */}
        <ResourceLibrarySection
          maxItems={8}
          seeAllHref="/staff/resources"
          initialData={dashboard.libraryResult}
        />

        {/* 4. Two-column row: Departments network map (left) + Recently updated (right) */}
        <section className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start lg:grid-cols-[1.25fr_0.75fr]">
          {/* Left: Departments interactive network map (tile grid fallback below md / list toggle) */}
          <DepartmentsNetworkMap
            departments={dashboard.departments}
            departmentsError={dashboard.departmentsError}
          />

          {/* Right: Recently updated (5 latest documents) */}
          <div aria-labelledby="dashboard-recent-heading">
            <h2
              id="dashboard-recent-heading"
              className="font-heading text-[20px] font-bold text-ink"
            >
              {staffDashboard.recentlyUpdated.title}
            </h2>

            <div className={`${card} mt-3`}>
              {dashboard.recentDocumentsError ? (
                <p className="font-sans text-sm text-muted">
                  {staffDashboard.recentlyUpdated.unavailable}
                </p>
              ) : dashboard.recentDocuments.length === 0 ? (
                <p className="font-sans text-sm text-muted">
                  {staffDashboard.recentlyUpdated.empty}
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {dashboard.recentDocuments.map((doc) => (
                    <li key={doc.id} className="py-1 first:pt-0 last:pb-0">
                      <Link
                        href={`/staff/documents?doc=${encodeURIComponent(doc.id)}`}
                        className={`${linkTileFocus} group -mx-2 flex items-center justify-between gap-4 rounded-[10px] px-2 py-2 transition-colors hover:bg-surface-alt/70`}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-sans text-sm font-semibold text-ink transition-colors group-hover:text-brand-red">
                            {doc.title}
                          </p>
                          {doc.departmentName && (
                            <p className="mt-0.5 truncate font-sans text-xs text-muted">
                              {doc.departmentName}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-sans text-xs text-muted tabular-nums">
                          {formatLagosShortDate(doc.updatedAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </PortalShell>
  );
}
