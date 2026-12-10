import ResourceLibrary from "@/components/ResourceLibrary";
import { getLibraryItems } from "@/lib/library";

/**
 * Server Component wrapper that fetches the cached Resource Library on the server
 * and passes strictly allowlisted items to the interactive client component.
 */
export default async function ResourceLibrarySection({
  maxItems = 8,
  seeAllHref = "/staff/resources",
  title = "Resource Library",
}: {
  maxItems?: number | null;
  seeAllHref?: string | null;
  title?: string;
}) {
  const { items, error, stale } = await getLibraryItems();

  return (
    <ResourceLibrary
      items={items}
      error={error}
      stale={stale}
      maxItems={maxItems}
      seeAllHref={seeAllHref}
      title={title}
    />
  );
}
