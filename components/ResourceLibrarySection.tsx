import ResourceLibrary from "@/components/ResourceLibrary";
import { getLibraryItems, type LibraryResult } from "@/lib/library";

/**
 * Server Component wrapper that fetches the cached Resource Library on the server
 * and passes strictly allowlisted items and ordered categories to the client UI.
 */
export default async function ResourceLibrarySection({
  maxItems = 8,
  seeAllHref = "/staff/resources",
  initialCategory = null,
  title = "Resource Library",
  initialData,
}: {
  maxItems?: number | null;
  seeAllHref?: string | null;
  initialCategory?: string | null;
  title?: string;
  initialData?: LibraryResult;
}) {
  const { items, categories, error, stale } =
    initialData ?? (await getLibraryItems());

  return (
    <ResourceLibrary
      items={items}
      categories={categories}
      error={error}
      stale={stale}
      maxItems={maxItems}
      seeAllHref={seeAllHref}
      initialCategory={initialCategory}
      title={title}
    />
  );
}
