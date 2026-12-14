import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PortalShell, { STAFF_NAV } from "@/components/PortalShell";
import { ResourceLibrarySkeleton } from "@/components/ResourceLibrary";
import ResourceLibrarySection from "@/components/ResourceLibrarySection";
import { requireRole } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Resource Library | Staff | MNS",
};

function readSingleParam(
  value: string | string[] | undefined
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : null;
}

export default async function StaffResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole(["staff"]);
  const params = await searchParams;
  const initialCategory = readSingleParam(params.category);

  return (
    <PortalShell
      view="Staff view"
      nav={STAFF_NAV}
      activeNav="Home"
      profile={profile}
    >
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <Link href="/staff" className="transition-colors hover:text-brand-red">
          Staff Home
        </Link>
        <span className="mx-1.5">›</span>
        <span className="text-ink">Resource Library</span>
      </nav>

      <Suspense fallback={<ResourceLibrarySkeleton count={12} />}>
        <ResourceLibrarySection
          maxItems={null}
          seeAllHref={null}
          initialCategory={initialCategory}
          title="All Resources"
        />
      </Suspense>
    </PortalShell>
  );
}
