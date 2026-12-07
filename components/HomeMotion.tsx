"use client";

import { useEffect } from "react";

// Homepage-only progressive-enhancement motion:
// - Reveals [data-reveal] elements once as they enter the viewport.
// - Toggles [data-scrolled="true"] on [data-public-header] after scrolling.
// Content stays fully visible without JavaScript and when reduced motion is enabled.
export default function HomeMotion() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-public-header]");
    const updateHeader = () => {
      if (!header) return;
      header.dataset.scrolled = window.scrollY > 8 ? "true" : "false";
    };
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    let observer: IntersectionObserver | null = null;

    if (!reducedMotion && "IntersectionObserver" in window && targets.length > 0) {
      const viewportCutoff = window.innerHeight * 0.96;

      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const el = entry.target as HTMLElement;
            el.dataset.revealState = "visible";
            observer?.unobserve(el);
          }
        },
        { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
      );

      for (const el of targets) {
        const rect = el.getBoundingClientRect();
        if (rect.top < viewportCutoff) {
          el.dataset.revealState = "visible";
        } else {
          el.dataset.revealState = "pending";
          observer.observe(el);
        }
      }
    }

    return () => {
      window.removeEventListener("scroll", updateHeader);
      observer?.disconnect();
    };
  }, []);

  return null;
}
