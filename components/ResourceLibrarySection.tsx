import ResourceLibrary from "@/components/ResourceLibrary";
import { getLibraryItems } from "@/lib/library";

/**
 * Server Component wrapper that fetches the cached Resource Library on the server
 * and passes strictly allowlisted items and ordered categories to the client UI.
 */
export default async function ResourceLibrarySection({
  maxItems = 8,
  seeAllHref = "/staff/resources",
  initialCategory = null,
  title = "Resource Library",
}: {
  maxItems?: number | null;
  seeAllHref?: string | null;
  initialCategory?: string | null;
  title?: string;
}) {
  const { items, categories, error, stale } = await getLibraryItems();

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
