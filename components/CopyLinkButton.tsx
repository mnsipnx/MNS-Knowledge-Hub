"use client";

import { useState } from "react";
import { btnOutlineRed } from "@/lib/ui";

export default function CopyLinkButton({ docId }: { docId: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      const url = new URL(window.location.pathname, window.location.origin);
      url.searchParams.set("doc", docId);
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy link failed:", err);
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`${btnOutlineRed} w-full`}
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
