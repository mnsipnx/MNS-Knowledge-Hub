"use client";

import Link from "next/link";
import { useState } from "react";
import {
  getPlaceholderIconKind,
  shouldUsePlaceholder,
  type PlaceholderIconKind,
} from "@/lib/library/placeholder";
import {
  filterLibraryItems,
  formatUpdatedDate,
  getVisibleCategoryNames,
} from "@/lib/library/transform";
import type { LibraryCategory, LibraryItem } from "@/lib/library/types";
import { btnOutlineRed, chip, chipActive } from "@/lib/ui";

function resolveInitialCategory(
  initialCategory: string | null | undefined,
  categoryOptions: string[]
): string {
  if (!initialCategory) return "All";
  const target = initialCategory.trim().toLowerCase();
  const match = categoryOptions.find((opt) => opt.toLowerCase() === target);
  return match ?? "All";
}

function FormatIcon({
  kind,
  className = "h-8 w-8 text-util",
}: {
  kind: PlaceholderIconKind;
  className?: string;
}) {
  switch (kind) {
    case "PDF":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </svg>
      );
    case "Video":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
          <polygon
            points="10 9 15.5 12 10 15 10 9"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case "Infographic":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="3" width="18" height="18" rx="2.5" />
          <path d="M8 17v-5" />
          <path d="M12 17V9" />
          <path d="M16 17v-7" />
        </svg>
      );
    case "PPT":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="2.5" y="4" width="19" height="12.5" rx="2" />
          <path d="M12 16.5V20" />
          <path d="M8.5 20h7" />
          <path d="M7 9.5h6" />
          <path d="M7 12.5h4" />
        </svg>
      );
    case "Animation":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M7 5v14" />
          <path d="M17 5v14" />
          <path
            d="M11 10.5 14 12l-3 1.5v-3Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
        </svg>
      );
  }
}

function ResourceCard({ item }: { item: LibraryItem }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showPlaceholder = shouldUsePlaceholder(item.thumbnailUrl, imageFailed);
  const placeholderKind = getPlaceholderIconKind(item.format);
  const formattedDate = formatUpdatedDate(item.lastUpdated);
  const visibleTags = item.tags.slice(0, 3);
  const extraTagCount = item.tags.length - visibleTags.length;

  return (
    <a
      href={item.link}
      target="_blank"
      rel="noopener noreferrer"
      className="home-card group flex h-full flex-col overflow-hidden rounded-[14px] border border-border bg-white shadow-[0_1px_1.5px_rgba(0,0,0,0.06)] transition-colors hover:border-brand-red/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red"
    >
      {/* 16:9 Thumbnail / Neutral Placeholder */}
      <div className="relative aspect-video w-full overflow-hidden border-b border-border bg-surface-alt">
        {showPlaceholder ? (
          <div
            data-placeholder-format={placeholderKind}
            className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-alt px-4 text-center"
          >
            <span className="flex h-13 w-13 items-center justify-center rounded-full border border-border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
              <FormatIcon kind={placeholderKind} />
            </span>
            <span className="font-heading text-[11px] font-semibold tracking-wide text-util uppercase">
              {item.format}
            </span>
          </div>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbnailUrl!}
              alt={`${item.name} preview`}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
              className="home-card-img h-full w-full object-cover"
            />
            {/* Subtle top dark fade so the format badge stays legible over thumbnail text */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/60 via-black/25 to-transparent"
            />
          </>
        )}

        {/* Format icon + label badge */}
        <span
          data-format-badge={item.format}
          className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-util/90 px-2.5 py-0.5 font-heading text-[11px] font-semibold text-white shadow-sm ring-1 ring-white/15 backdrop-blur-sm"
        >
          <FormatIcon
            kind={placeholderKind}
            className="h-3.5 w-3.5 shrink-0 text-white"
          />
          {item.format}
        </span>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-[14px]">
        <h3 className="line-clamp-2 font-heading text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand-red">
          {item.name}
        </h3>

        {item.description ? (
          <p className="mt-1.5 line-clamp-2 font-sans text-[13px] leading-relaxed text-copy">
            {item.description}
          </p>
        ) : (
          <p className="mt-1.5 font-sans text-[13px] text-muted">
            Open resource in a new tab.
          </p>
        )}

        {visibleTags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-full bg-surface-alt px-2 py-0.5 font-sans text-[10px] font-medium text-muted"
              >
                {tag}
              </span>
            ))}
            {extraTagCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-surface-alt px-2 py-0.5 font-sans text-[10px] font-medium text-muted">
                +{extraTagCount}
              </span>
            )}
          </div>
        )}

        {/* Footer: Audience chip + Updated date */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
          <span className="inline-flex max-w-[55%] items-center truncate rounded-full border border-border bg-surface-alt/70 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-util">
            {item.audience}
          </span>
          {formattedDate && (
            <span className="shrink-0 font-sans text-[11px] text-muted">
              Updated {formattedDate}
            </span>
          )}
        </div>
      </div>
    </a>
  );
}

export function ResourceLibrarySkeleton({ count = 8 }: { count?: number }) {
  return (
    <section aria-label="Loading Resource Library" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="h-7 w-48 animate-pulse rounded-full bg-placeholder" />
          <div className="mt-2 h-4 w-72 animate-pulse rounded-full bg-surface-alt" />
        </div>
        <div className="h-9 w-24 animate-pulse rounded-full bg-placeholder" />
      </div>

      <div className="mt-5 flex flex-col gap-3">
        <div className="h-10 w-full animate-pulse rounded-[10px] bg-surface-alt sm:max-w-md" />
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 5 }).map((_, idx) => (
            <span
              key={idx}
              className="h-7 w-24 animate-pulse rounded-full bg-placeholder"
            />
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex flex-col overflow-hidden rounded-[14px] border border-border bg-white shadow-[0_1px_1.5px_rgba(0,0,0,0.06)]"
          >
            <div className="aspect-video w-full animate-pulse bg-placeholder" />
            <div className="flex flex-1 flex-col p-[14px]">
              <div className="h-4 w-4/5 animate-pulse rounded-full bg-placeholder" />
              <div className="mt-2.5 h-3 w-full animate-pulse rounded-full bg-surface-alt" />
              <div className="mt-1.5 h-3 w-3/4 animate-pulse rounded-full bg-surface-alt" />
              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="h-5 w-16 animate-pulse rounded-full bg-placeholder" />
                <div className="h-3.5 w-24 animate-pulse rounded-full bg-surface-alt" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export type ResourceLibraryProps = {
  items: LibraryItem[];
  categories: LibraryCategory[];
  error?: boolean;
  stale?: boolean;
  loading?: boolean;
  maxItems?: number | null;
  seeAllHref?: string | null;
  initialCategory?: string | null;
  title?: string;
};

export default function ResourceLibrary({
  items,
  categories,
  error = false,
  stale = false,
  loading = false,
  maxItems = 8,
  seeAllHref = "/staff/resources",
  initialCategory = null,
  title = "Resource Library",
}: ResourceLibraryProps) {
  const categoryOptions = ["All", ...getVisibleCategoryNames(items, categories)];

  const [selectedCategory, setSelectedCategory] = useState<string>(() =>
    resolveInitialCategory(initialCategory, categoryOptions)
  );
  const [searchQuery, setSearchQuery] = useState("");

  if (loading) {
    return <ResourceLibrarySkeleton count={maxItems ?? 8} />;
  }

  const activeCategory = categoryOptions.includes(selectedCategory)
    ? selectedCategory
    : "All";

  const filteredItems = filterLibraryItems(items, {
    category: activeCategory,
    categories,
    query: searchQuery,
  });

  const visibleItems =
    typeof maxItems === "number"
      ? filteredItems.slice(0, maxItems)
      : filteredItems;

  const hasActiveFilters =
    activeCategory !== "All" || searchQuery.trim().length > 0;

  const resolvedSeeAllHref = seeAllHref
    ? activeCategory !== "All"
      ? `${seeAllHref}?category=${encodeURIComponent(activeCategory)}`
      : seeAllHref
    : null;

  function resetFilters() {
    setSelectedCategory("All");
    setSearchQuery("");
  }

  return (
    <section aria-labelledby="resource-library-heading" className="mt-10">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="resource-library-heading"
            className="font-heading text-[22px] font-bold text-ink"
          >
            {title}
          </h2>
          <p className="mt-1 font-sans text-sm text-copy">
            Latest published guides, decks, videos, and visual aids for MNS staff.
          </p>
        </div>

        {resolvedSeeAllHref && (
          <Link href={resolvedSeeAllHref} className={`${btnOutlineRed} gap-1.5`}>
            See all
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>

      {/* Error / Cached Fallback Notice (never exposes raw error messages) */}
      {error && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2.5 rounded-[14px] border border-brand-red/30 bg-brand-red/[0.04] px-4 py-2.5 font-sans text-xs text-util"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-brand-red"
          />
          <span>
            {stale && items.length > 0
              ? "Showing the last cached resources — live updates are temporarily unavailable."
              : "We couldn't refresh the Resource Library right now. Please check back shortly."}
          </span>
        </div>
      )}

      {/* Search Box + Category Filter Chips (from Lists tab) */}
      <div className="mt-5 flex flex-col gap-3">
        <div className="relative w-full sm:max-w-md">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, description, category, or tags…"
            aria-label="Search resources by name, description, category, or tags"
            className="w-full rounded-[10px] border border-border-strong bg-white py-[9px] pr-9 pl-9 font-sans text-[13px] text-ink placeholder:text-muted focus:border-ink focus:outline-none"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 inline-flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-alt hover:text-ink"
            >
              ×
            </button>
          )}
        </div>

        {categoryOptions.length > 1 && (
          <div
            role="group"
            aria-label="Filter resources by category"
            className="flex flex-wrap items-center gap-2"
          >
            {categoryOptions.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedCategory(category)}
                  className={
                    isActive
                      ? `${chipActive} cursor-pointer px-3.5 py-1.5 text-xs`
                      : `${chip} cursor-pointer px-3.5 py-1.5 text-xs text-util hover:border-border-strong hover:text-ink`
                  }
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State or Responsive Card Grid */}
      {items.length === 0 ? (
        <div className="mt-6 rounded-[14px] border border-border bg-white px-6 py-12 text-center shadow-[0_1px_1.5px_rgba(0,0,0,0.04)]">
          <p className="font-heading text-base font-semibold text-ink">
            No resources published yet
          </p>
          <p className="mt-1 font-sans text-sm text-muted">
            Published staff resources will appear here automatically.
          </p>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="mt-6 rounded-[14px] border border-border bg-white px-6 py-10 text-center shadow-[0_1px_1.5px_rgba(0,0,0,0.04)]">
          <p className="font-heading text-sm font-semibold text-ink">
            {hasActiveFilters
              ? "No resources match your current filters"
              : "No resources available"}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className={`${btnOutlineRed} mt-3`}
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleItems.map((item) => (
            <ResourceCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </section>
  );
}
