import Link from "next/link";
import LogoPlaceholder from "@/components/LogoPlaceholder";
import { nav } from "@/lib/content";
import { btnPrimary } from "@/lib/ui";

export default function PublicHeader() {
  return (
    <header
      data-public-header
      className="flex h-16 items-center gap-[22px] border-b border-border bg-white px-6"
    >
      <Link href="/" aria-label="MNS home">
        <LogoPlaceholder />
      </Link>

      <nav className="hidden items-center gap-[22px] font-heading text-sm font-medium text-copy md:flex">
        {nav.map((item) =>
          "items" in item ? (
            <div key={item.label} className="group relative">
              <a
                href={item.href}
                className="flex cursor-pointer items-center gap-1 py-5 transition-colors duration-200 hover:text-ink"
              >
                {item.label} <span className="text-[8px]">▾</span>
              </a>
              <ul className="home-dropdown pointer-events-none invisible absolute top-full left-0 z-20 min-w-52 rounded-xl border border-border bg-white p-2 opacity-0 shadow-md group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100">
                {item.items.map((sub) => (
                  <li key={sub.label}>
                    <a
                      href={sub.href}
                      className="block rounded-lg px-3 py-2 transition-colors duration-150 hover:bg-surface-alt"
                    >
                      {sub.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <a
              key={item.label}
              href={item.href}
              className="transition-colors duration-200 hover:text-ink"
            >
              {item.label}
            </a>
          )
        )}
      </nav>

      <div className="flex-1" />
      <Link href="/signin" className={`${btnPrimary} home-btn gap-1.5 duration-200`}>
        Sign in
        <span aria-hidden className="home-btn-arrow">
          →
        </span>
      </Link>
    </header>
  );
}
