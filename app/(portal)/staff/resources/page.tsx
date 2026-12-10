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

export default async function StaffResourcesPage() {
  const profile = await requireRole(["staff"]);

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
          title="All Resources"
        />
      </Suspense>
    </PortalShell>
  );
}
