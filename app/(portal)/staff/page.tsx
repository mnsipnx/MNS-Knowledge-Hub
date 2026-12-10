import { Suspense } from "react";
import PortalShell, { STAFF_NAV } from "@/components/PortalShell";
import PortalWelcome from "@/components/PortalWelcome";
import { ResourceLibrarySkeleton } from "@/components/ResourceLibrary";
import ResourceLibrarySection from "@/components/ResourceLibrarySection";
import { requireRole } from "@/lib/auth";

export default async function StaffPage() {
  const profile = await requireRole(["staff"]);
  return (
    <PortalShell
      view="Staff view"
      nav={STAFF_NAV}
      activeNav="Home"
      profile={profile}
    >
      <PortalWelcome profile={profile} blurb="You are signed in to the staff view." />

      {/* Resource Library sits below the welcome / search & department tiles section */}
      <Suspense fallback={<ResourceLibrarySkeleton count={8} />}>
        <ResourceLibrarySection maxItems={8} seeAllHref="/staff/resources" />
      </Suspense>
    </PortalShell>
  );
}
