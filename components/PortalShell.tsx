import type { ReactNode } from "react";
import Link from "next/link";
import LogoPlaceholder from "@/components/LogoPlaceholder";
import UtilityBar from "@/components/UtilityBar";
import { roleLabel } from "@/lib/roles";
import { chipActive } from "@/lib/ui";
import type { Profile } from "@/lib/auth";

export const STAFF_NAV = [
  "Home",
  "Departments",
  "Documents",
  "Templates",
  "Projects",
  "Onboarding",
];

const STAFF_NAV_LINKS: Record<string, string> = {
  Home: "/staff",
  Departments: "/staff/departments",
  Documents: "/staff/documents",
  Templates: "/staff/templates",
  Projects: "/staff/projects",
  Onboarding: "/staff/onboarding",
};

// Shared frame for the four signed-in views. Navigation items are placeholders in Step 1.
export default function PortalShell({
  view,
  nav,
  profile,
  activeNav,
  searchQuery,
  mainClassName,
  children,
}: {
  view: string;
  nav: string[];
  profile: Profile;
  activeNav?: string;
  searchQuery?: string;
  mainClassName?: string;
  children: ReactNode;
}) {
  const isStaff = profile.role === "staff";
  const initial = (profile.full_name ?? profile.email).charAt(0).toUpperCase();

  return (
    <>
      <UtilityBar label={view}>
        {isStaff && <span className="opacity-80">Help</span>}
        <form action="/auth/signout" method="post">
          <button type="submit" className="cursor-pointer uppercase">
            Sign out
          </button>
        </form>
      </UtilityBar>
      <header className="flex h-16 items-center gap-5 border-b border-border bg-white px-6">
        {isStaff ? (
          <Link href="/staff" aria-label="MNS staff home" className="shrink-0">
            <LogoPlaceholder />
          </Link>
        ) : (
          <LogoPlaceholder />
        )}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 font-heading text-[13px] font-medium text-copy md:flex"
        >
          {nav.map((n) => {
            const isActive = isStaff && activeNav === n;
            const href = isStaff ? STAFF_NAV_LINKS[n] : undefined;
            const cls = isActive
              ? "cursor-pointer rounded-full bg-surface-alt px-3 py-1.5 font-semibold text-brand-red whitespace-nowrap transition-colors"
              : "cursor-pointer rounded-full px-3 py-1.5 whitespace-nowrap transition-colors hover:bg-surface-alt hover:text-ink";
            if (href) {
              return (
                <Link
                  key={n}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cls}
                >
                  {n}
                </Link>
              );
            }
            return (
              <span key={n} className="px-2 py-1.5 whitespace-nowrap">
                {n}
              </span>
            );
          })}
        </nav>
        <div className="flex-1" />
        {isStaff && (
          <>
            <form action="/staff/documents" method="get" className="shrink-0">
              <input
                key={searchQuery ?? ""}
                type="search"
                name="q"
                defaultValue={searchQuery ?? ""}
                placeholder="Search…"
                aria-label="Search documents"
                className="w-[120px] rounded-[10px] border border-border-strong bg-white px-3 py-[6px] text-[13px] text-ink placeholder:text-muted focus:border-ink focus:outline-none"
              />
            </form>
            <button
              type="button"
              disabled
              title="Coming soon"
              className="inline-flex shrink-0 cursor-not-allowed items-center justify-center rounded-full bg-brand-red px-4 py-[6px] font-heading text-sm font-semibold whitespace-nowrap text-white opacity-75"
            >
              Ask AI
            </button>
          </>
        )}
        <span
          className={
            isStaff
              ? `${chipActive} shrink-0`
              : "rounded-full bg-ink px-3 py-1 font-heading text-xs font-semibold text-white"
          }
        >
          {roleLabel[profile.role]}
        </span>
        <span
          aria-hidden
          className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border border-border-strong bg-placeholder text-xs font-bold text-ink"
        >
          {initial}
        </span>
      </header>
      <main className={mainClassName ?? "mx-auto max-w-6xl px-6 py-8"}>{children}</main>
    </>
  );
}
