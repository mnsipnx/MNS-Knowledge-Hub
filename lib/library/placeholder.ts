import type { KnownLibraryFormat } from "./types";

export type PlaceholderIconKind = KnownLibraryFormat | "Default";

export function shouldUsePlaceholder(
  thumbnailUrl: string | null | undefined,
  imageFailed = false
): boolean {
  if (imageFailed) return true;
  if (!thumbnailUrl) return true;
  return !thumbnailUrl.startsWith("https://");
}

export function getPlaceholderIconKind(format: string): PlaceholderIconKind {
  switch (format.trim().toLowerCase()) {
    case "pdf":
      return "PDF";
    case "video":
      return "Video";
    case "infographic":
      return "Infographic";
    case "ppt":
    case "pptx":
    case "slides":
    case "powerpoint":
      return "PPT";
    case "animation":
      return "Animation";
    default:
      return "Default";
  }
}
