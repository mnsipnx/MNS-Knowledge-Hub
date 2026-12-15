"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { staffDashboard } from "@/lib/content";

export type StaffMetricTilesProps = {
  documentsCount: number | null;
  updatedThisWeekCount: number | null;
  reviewsDueCount: number | null;
  publishedPercent: number | null;
  publishedCount: number | null;
  totalMaterialsCount: number | null;
};

const RING_SIZE = 88;
const RING_STROKE = 8;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const COUNT_DURATION_MS = 800;
const RING_DURATION_MS = 1000;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function interpolate(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in values ? String(values[key]) : `{${key}}`
  );
}

function DocumentsIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function CalendarCheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
      <path d="M8 2.5v4" />
      <path d="M16 2.5v4" />
      <path d="M3 9.5h18" />
      <path d="m9.5 15 1.8 1.8 3.7-3.8" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function GreenCheckIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-[#15803d]"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="m6.8 10.2 2.1 2.1 4.3-4.5" />
    </svg>
  );
}

function ViewCue() {
  return (
    <span
      aria-hidden="true"
      className="dash-tile-view inline-flex items-center gap-1 font-heading text-[11px] font-semibold text-brand-red"
    >
      {staffDashboard.tiles.viewAction}
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
      >
        <path d="M3.5 8h9" />
        <path d="m8.5 4 4 4-4 4" />
      </svg>
    </span>
  );
}

const tileBaseClass =
  "dash-tile flex w-full flex-col justify-between rounded-[14px] border border-border bg-white p-4 sm:p-5";

const linkFocusClass =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red";

const iconChipClass =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-red/[0.08] text-brand-red";

const tileLabelClass =
  "font-heading text-[10px] font-bold uppercase tracking-[0.08em] text-muted";

export default function StaffMetricTiles({
  documentsCount,
  updatedThisWeekCount,
  reviewsDueCount,
  publishedPercent,
  publishedCount,
  totalMaterialsCount,
}: StaffMetricTilesProps) {
  const docsNumRef = useRef<HTMLSpanElement>(null);
  const updatedNumRef = useRef<HTMLSpanElement>(null);
  const reviewsNumRef = useRef<HTMLSpanElement>(null);
  const publishedNumRef = useRef<HTMLSpanElement>(null);
  const ringCircleRef = useRef<SVGCircleElement>(null);

  const clampedPercent =
    publishedPercent === null
      ? 0
      : Math.max(0, Math.min(100, publishedPercent));
  const finalRingOffset = RING_CIRCUMFERENCE * (1 - clampedPercent / 100);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const counters: Array<{
      el: HTMLSpanElement | null;
      target: number;
      suffix: string;
    }> = [];

    if (documentsCount !== null && documentsCount > 0) {
      counters.push({
        el: docsNumRef.current,
        target: documentsCount,
        suffix: "",
      });
    }
    if (updatedThisWeekCount !== null && updatedThisWeekCount > 0) {
      counters.push({
        el: updatedNumRef.current,
        target: updatedThisWeekCount,
        suffix: "",
      });
    }
    if (reviewsDueCount !== null && reviewsDueCount > 0) {
      counters.push({
        el: reviewsNumRef.current,
        target: reviewsDueCount,
        suffix: "",
      });
    }
    if (publishedPercent !== null && clampedPercent > 0) {
      counters.push({
        el: publishedNumRef.current,
        target: clampedPercent,
        suffix: "%",
      });
    }

    const ringEl =
      publishedPercent !== null && clampedPercent > 0
        ? ringCircleRef.current
        : null;

    if (counters.length === 0 && !ringEl) {
      return;
    }

    for (const c of counters) {
      if (c.el) c.el.textContent = `0${c.suffix}`;
    }
    if (ringEl) {
      ringEl.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    }

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;

      const countProgress = Math.min(1, elapsed / COUNT_DURATION_MS);
      const countEased = easeOutCubic(countProgress);
      for (const c of counters) {
        if (!c.el) continue;
        const val =
          countProgress >= 1 ? c.target : Math.round(c.target * countEased);
        c.el.textContent = `${val}${c.suffix}`;
      }

      if (ringEl) {
        const ringProgress = Math.min(1, elapsed / RING_DURATION_MS);
        const ringEased = easeOutCubic(ringProgress);
        const currentOffset =
          RING_CIRCUMFERENCE -
          (RING_CIRCUMFERENCE - finalRingOffset) * ringEased;
        ringEl.style.strokeDashoffset = String(
          ringProgress >= 1 ? finalRingOffset : currentOffset
        );
      }

      if (elapsed < RING_DURATION_MS) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      for (const c of counters) {
        if (c.el) c.el.textContent = `${c.target}${c.suffix}`;
      }
      if (ringEl) {
        ringEl.style.strokeDashoffset = String(finalRingOffset);
      }
    };
  }, [
    documentsCount,
    updatedThisWeekCount,
    reviewsDueCount,
    publishedPercent,
    clampedPercent,
    finalRingOffset,
  ]);

  const docsDisplay =
    documentsCount === null
      ? staffDashboard.fallbackValue
      : String(documentsCount);
  const docsContext =
    documentsCount === null
      ? staffDashboard.tiles.unavailable
      : interpolate(
          documentsCount === 1
            ? staffDashboard.tiles.documents.contextSingular
            : staffDashboard.tiles.documents.contextPlural,
          { n: documentsCount }
        );

  const updatedDisplay =
    updatedThisWeekCount === null
      ? staffDashboard.fallbackValue
      : String(updatedThisWeekCount);
  const updatedContext =
    updatedThisWeekCount === null
      ? staffDashboard.tiles.unavailable
      : updatedThisWeekCount > 0
        ? interpolate(staffDashboard.tiles.updated.contextActive, {
            n: updatedThisWeekCount,
          })
        : staffDashboard.tiles.updated.contextZero;

  const reviewsDisplay =
    reviewsDueCount === null
      ? staffDashboard.fallbackValue
      : String(reviewsDueCount);
  const reviewsHighlighted = reviewsDueCount !== null && reviewsDueCount > 0;
  const reviewsClear = reviewsDueCount === 0;
  const reviewsContext =
    reviewsDueCount === null
      ? staffDashboard.tiles.unavailable
      : reviewsDueCount > 0
        ? interpolate(staffDashboard.tiles.reviewsDue.contextDue, {
            n: reviewsDueCount,
          })
        : staffDashboard.tiles.reviewsDue.contextClear;

  const publishedDisplay =
    publishedPercent === null
      ? staffDashboard.fallbackValue
      : `${clampedPercent}%`;
  const hasMaterialRatio =
    publishedCount !== null && totalMaterialsCount !== null;
  const publishedRatio = hasMaterialRatio
    ? interpolate(staffDashboard.tiles.published.ratio, {
        x: publishedCount,
        y: totalMaterialsCount,
      })
    : null;
  const publishedContext = hasMaterialRatio
    ? interpolate(staffDashboard.tiles.published.context, {
        x: publishedCount,
        y: totalMaterialsCount,
      })
    : staffDashboard.tiles.unavailable;

  return (
    <section
      aria-label={staffDashboard.aria.metricsSection}
      className="relative z-10 -mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.4fr]"
    >
      {/* 1. Documents */}
      <div
        className="dash-tile-enter flex"
        style={{ "--tile-delay": "0ms" } as CSSProperties}
      >
        <Link
          href="/staff/documents"
          className={`${tileBaseClass} ${linkFocusClass} group hover:border-brand-red/35`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className={iconChipClass}>
              <DocumentsIcon />
            </span>
            <ViewCue />
          </div>

          <div className="mt-4">
            <span className={`block ${tileLabelClass}`}>
              {staffDashboard.tiles.documents.label}
            </span>
            <span
              ref={docsNumRef}
              className="mt-1.5 block font-heading text-[40px] font-extrabold leading-none tracking-tight text-ink tabular-nums"
            >
              {docsDisplay}
            </span>
          </div>

          <p className="mt-3 font-sans text-[13px] leading-snug text-muted">
            {docsContext}
          </p>
        </Link>
      </div>

      {/* 2. Updated */}
      <div
        className="dash-tile-enter flex"
        style={{ "--tile-delay": "80ms" } as CSSProperties}
      >
        <Link
          href="/staff/documents?view=recent"
          className={`${tileBaseClass} ${linkFocusClass} group hover:border-brand-red/35`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className={iconChipClass}>
              <ClockIcon />
            </span>
            <ViewCue />
          </div>

          <div className="mt-4">
            <span className={`block ${tileLabelClass}`}>
              {staffDashboard.tiles.updated.label}
            </span>
            <span
              ref={updatedNumRef}
              className="mt-1.5 block font-heading text-[40px] font-extrabold leading-none tracking-tight text-ink tabular-nums"
            >
              {updatedDisplay}
            </span>
          </div>

          <p className="mt-3 font-sans text-[13px] leading-snug text-muted">
            {updatedContext}
          </p>
        </Link>
      </div>

      {/* 3. Reviews due */}
      <div
        className="dash-tile-enter flex"
        style={{ "--tile-delay": "160ms" } as CSSProperties}
      >
        <Link
          href="/staff/documents?view=review"
          className={`${tileBaseClass} ${linkFocusClass} group hover:border-brand-red/35`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className={iconChipClass}>
              <CalendarCheckIcon />
            </span>
            <ViewCue />
          </div>

          <div className="mt-4">
            <span className={`block ${tileLabelClass}`}>
              {staffDashboard.tiles.reviewsDue.label}
            </span>
            <span
              ref={reviewsNumRef}
              className={`mt-1.5 block font-heading text-[40px] font-extrabold leading-none tracking-tight tabular-nums ${
                reviewsHighlighted ? "text-brand-red" : "text-ink"
              }`}
            >
              {reviewsDisplay}
            </span>
          </div>

          <p className="mt-3 flex items-center gap-1.5 font-sans text-[13px] leading-snug text-muted">
            {reviewsClear && <GreenCheckIcon />}
            <span>{reviewsContext}</span>
          </p>
        </Link>
      </div>

      {/* 4. Published (1.4x width on desktop) */}
      <div
        className="dash-tile-enter flex"
        style={{ "--tile-delay": "240ms" } as CSSProperties}
      >
        <div
          aria-label={`${staffDashboard.aria.publishedProgress}: ${publishedDisplay}`}
          className={`${tileBaseClass} hover:border-border-strong`}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className={iconChipClass}>
                <CheckCircleIcon />
              </span>

              <div className="mt-4">
                <span className={`block ${tileLabelClass}`}>
                  {staffDashboard.tiles.published.label}
                </span>
                <span
                  ref={publishedNumRef}
                  className="mt-1.5 block font-heading text-[40px] font-extrabold leading-none tracking-tight text-ink tabular-nums"
                >
                  {publishedDisplay}
                </span>
              </div>
            </div>

            <div className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center">
              <svg
                width={RING_SIZE}
                height={RING_SIZE}
                viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                aria-hidden="true"
                className="h-[88px] w-[88px]"
              >
                <circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={RING_RADIUS}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={RING_STROKE}
                  className="text-placeholder"
                />
                {publishedPercent !== null && clampedPercent > 0 && (
                  <circle
                    ref={ringCircleRef}
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={finalRingOffset}
                    transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
                    className="text-brand-red"
                  />
                )}
              </svg>
              {publishedRatio && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center px-2.5 text-center font-heading text-[11px] font-bold leading-tight text-ink tabular-nums">
                  {publishedRatio}
                </span>
              )}
            </div>
          </div>

          <p className="mt-3 font-sans text-[13px] leading-snug text-muted">
            {publishedContext}
          </p>
        </div>
      </div>
    </section>
  );
}
