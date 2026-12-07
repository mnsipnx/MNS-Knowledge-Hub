import type { Metadata } from "next";
import Link from "next/link";
import PortalShell, { STAFF_NAV } from "@/components/PortalShell";
import { requireRole } from "@/lib/auth";
import { btnPrimary } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Projects | Staff | MNS",
};

export default async function StaffProjectsPage() {
  const profile = await requireRole(["staff"]);
  return (
    <PortalShell
      view="Staff view"
      nav={STAFF_NAV}
      activeNav="Projects"
      profile={profile}
    >
      <h1 className="font-heading text-[28px] font-bold text-ink">Projects</h1>
      <p className="mt-2 text-copy">
        Active and completed MNS deployment projects and documentation.
      </p>
      <div className="mt-6 rounded-[14px] border border-dashed border-border-strong p-6 text-sm text-muted">
        <p>The Projects view is being built in the next step.</p>
        <Link href="/staff/documents" className={`${btnPrimary} mt-4`}>
          Open Documents
        </Link>
      </div>
    </PortalShell>
  );
}
