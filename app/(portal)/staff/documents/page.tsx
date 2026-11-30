import type { Metadata } from "next";
import Link from "next/link";
import PortalShell from "@/components/PortalShell";
import CopyLinkButton from "@/components/CopyLinkButton";
import { requireRole } from "@/lib/auth";
import {
  buildDocumentsHref,
  formatAudienceChip,
  formatShortDate,
  formatVersion,
  loadDocumentsPageData,
  parseDocumentParams,
  safeDriveUrl,
  type FolderItem,
} from "@/lib/documents";
import { btnOutlineRed, chip, chipActive } from "@/lib/ui";

export const metadata: Metadata = {
  title: "Documents | Staff | MNS",
};

const STAFF_NAV = [
  "Home",
  "Departments",
  "Documents",
  "Templates",
  "Projects",
  "Onboarding",
];

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: Array<{ value: string; label: string }>;
}) {
  const isSelected = Boolean(value);
  return (
    <div className="relative inline-flex items-center">
      <select
        name={name}
        aria-label={label}
        defaultValue={value ?? ""}
        className={`cursor-pointer appearance-none rounded-full border py-[3px] pr-6 pl-[11px] font-sans text-[11px] font-semibold transition-colors focus:border-ink focus:outline-none ${
          isSelected
            ? "border-brand-red bg-white text-brand-red"
            : "border-border bg-white text-copy hover:border-border-strong"
        }`}
      >
        <option value="">{label}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden
        className={`pointer-events-none absolute right-2 text-[9px] ${
          isSelected ? "text-brand-red" : "text-copy"
        }`}
      >
        ▾
      </span>
    </div>
  );
}

export default async function StaffDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole(["staff"]);
  const rawParams = await searchParams;
  const params = parseDocumentParams(rawParams);

  const {
    folders,
    documents,
    selectedDoc,
    selectedFolder,
    parentFolder,
    filterOptions,
  } = await loadDocumentsPageData(params);

  const topLevelFolders = folders.filter((f) => !f.parent_id);
  const childrenByParent = new Map<string, FolderItem[]>();
  for (const folder of folders) {
    if (folder.parent_id) {
      const list = childrenByParent.get(folder.parent_id) ?? [];
      list.push(folder);
      childrenByParent.set(folder.parent_id, list);
    }
  }

  const openParentId = selectedFolder
    ? (selectedFolder.parent_id ?? selectedFolder.id)
    : (topLevelFolders[0]?.id ?? null);

  const breadcrumbParts = ["Documents"];
  if (parentFolder) breadcrumbParts.push(parentFolder.name);
  if (selectedFolder) {
    breadcrumbParts.push(selectedFolder.name);
  } else if (params.view === "recent") {
    breadcrumbParts.push("Recent");
  } else if (params.view === "review") {
    breadcrumbParts.push("Needs review");
  } else {
    breadcrumbParts.push("All documents");
  }

  const heading = selectedFolder ? selectedFolder.name : "All documents";
  const driveHref = selectedDoc ? safeDriveUrl(selectedDoc.drive_url) : null;
  const audienceChip = selectedDoc ? formatAudienceChip(selectedDoc.audience) : null;

  return (
    <PortalShell
      view="Staff view"
      nav={STAFF_NAV}
      activeNav="Documents"
      searchQuery={params.q}
      mainClassName="px-6 py-5"
      profile={profile}
    >
      <div className="flex flex-col gap-[18px] lg:flex-row lg:items-start">
        {/* Left: Library card (190px) */}
        <aside className="w-full shrink-0 rounded-[14px] border border-border bg-white p-[14px] lg:w-[190px]">
          <h2 className="font-heading text-[14px] font-bold text-ink">Library</h2>

          <div className="mt-[6px] flex flex-wrap gap-1">
            <Link
              href={buildDocumentsHref(params, {
                view: params.view === "recent" ? undefined : "recent",
                doc: undefined,
              })}
              className={
                params.view === "recent"
                  ? chipActive
                  : `${chip} hover:border-border-strong hover:text-ink`
              }
            >
              Recent
            </Link>
            <button
              type="button"
              disabled
              title="Coming soon"
              className={`${chip} cursor-not-allowed opacity-50`}
            >
              Favourites
            </button>
            <Link
              href={buildDocumentsHref(params, {
                view: params.view === "review" ? undefined : "review",
                doc: undefined,
              })}
              className={
                params.view === "review"
                  ? chipActive
                  : `${chip} hover:border-border-strong hover:text-ink`
              }
            >
              Needs review
            </Link>
          </div>

          <nav aria-label="Document folders" className="mt-2.5 flex flex-col gap-[6px] text-xs">
            {topLevelFolders.length === 0 ? (
              <p className="text-muted">No folders yet.</p>
            ) : (
              topLevelFolders.map((group) => {
                const isOpen = openParentId === group.id;
                const isSelected = selectedFolder?.id === group.id;
                const children = childrenByParent.get(group.id) ?? [];

                return (
                  <div key={group.id} className="flex flex-col gap-[6px]">
                    <Link
                      href={buildDocumentsHref(params, {
                        folder: isSelected ? undefined : group.id,
                        doc: undefined,
                      })}
                      aria-current={isSelected ? "page" : undefined}
                      className={`leading-snug transition-colors ${
                        isSelected
                          ? "font-bold text-brand-red"
                          : isOpen
                            ? "font-bold text-ink"
                            : "font-normal text-copy hover:text-ink"
                      }`}
                    >
                      {isOpen ? "▾" : "▸"} {group.name}
                    </Link>

                    {isOpen && children.length > 0 && (
                      <div className="flex flex-col gap-[6px] pl-5">
                        {children.map((child) => {
                          const isChildSelected = selectedFolder?.id === child.id;
                          return (
                            <Link
                              key={child.id}
                              href={buildDocumentsHref(params, {
                                folder: isChildSelected ? group.id : child.id,
                                doc: undefined,
                              })}
                              aria-current={isChildSelected ? "page" : undefined}
                              className={`leading-snug transition-colors ${
                                isChildSelected
                                  ? "font-semibold text-brand-red"
                                  : "font-normal text-copy hover:text-ink"
                              }`}
                            >
                              {child.name}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </nav>
        </aside>

        {/* Middle: Documents list */}
        <section className="flex min-w-0 flex-1 flex-col gap-[10px]">
          <div className="flex flex-wrap items-center gap-[6px]">
            <Link href="/staff/documents" className={chipActive}>
              All documents
            </Link>
            <button
              type="button"
              disabled
              title="Coming soon"
              className={`${chip} cursor-not-allowed opacity-50`}
            >
              Learning and Development
            </button>
          </div>

          <p className="text-xs text-muted">{breadcrumbParts.join(" › ")}</p>

          <h1 className="font-heading text-[22px] font-bold leading-tight text-ink">
            {heading}
          </h1>

          <form
            key={[
              params.q ?? "",
              params.dept ?? "",
              params.service ?? "",
              params.type ?? "",
              params.platform ?? "",
              params.year ?? "",
              params.status ?? "",
            ].join("|")}
            action="/staff/documents"
            method="get"
            className="flex flex-col gap-[10px]"
          >
            {selectedFolder && (
              <input type="hidden" name="folder" value={selectedFolder.id} />
            )}
            {params.view && <input type="hidden" name="view" value={params.view} />}

            <input
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search names, tags and text inside files…"
              aria-label="Search names, tags and text inside files"
              className="w-full rounded-[10px] border border-border-strong bg-white px-3 py-[9px] text-[13px] text-ink placeholder:text-muted focus:border-ink focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-[6px]">
              <FilterSelect
                name="dept"
                label="Department"
                value={params.dept}
                options={filterOptions.departments.map((d) => ({
                  value: d.id,
                  label: d.name,
                }))}
              />
              <FilterSelect
                name="service"
                label="Service"
                value={params.service}
                options={filterOptions.services.map((s) => ({ value: s, label: s }))}
              />
              <FilterSelect
                name="type"
                label="Type"
                value={params.type}
                options={filterOptions.types.map((t) => ({ value: t, label: t }))}
              />
              <FilterSelect
                name="platform"
                label="Platform"
                value={params.platform}
                options={filterOptions.platforms.map((p) => ({ value: p, label: p }))}
              />
              <FilterSelect
                name="year"
                label="Year"
                value={params.year}
                options={filterOptions.years.map((y) => ({
                  value: String(y),
                  label: String(y),
                }))}
              />
              <FilterSelect
                name="status"
                label="Status"
                value={params.status}
                options={filterOptions.statuses.map((s) => ({ value: s, label: s }))}
              />

              <button
                type="submit"
                className={`${chipActive} cursor-pointer hover:bg-brand-red-dark`}
              >
                Apply
              </button>
              <Link
                href="/staff/documents"
                className={`${chip} hover:border-border-strong hover:text-ink`}
              >
                Clear
              </Link>
            </div>
          </form>

          {/* Documents table */}
          <div
            role="table"
            aria-label="Documents"
            className="w-full overflow-x-auto rounded-[10px] border border-border bg-white text-xs text-ink"
          >
            <div className="min-w-[500px]">
              <div
                role="row"
                className="grid grid-cols-[minmax(180px,1fr)_70px_60px_80px_88px] items-center gap-[6px] bg-placeholder px-[10px] py-[9px] font-bold text-ink"
              >
                <span role="columnheader">Name</span>
                <span role="columnheader">Type</span>
                <span role="columnheader">Version</span>
                <span role="columnheader">Status</span>
                <span role="columnheader">Updated</span>
              </div>

              {documents.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted">
                  No documents match the current filters.
                </div>
              ) : (
                documents.map((doc) => {
                  const isSelected = selectedDoc?.id === doc.id;
                  return (
                    <Link
                      key={doc.id}
                      role="row"
                      href={buildDocumentsHref(params, { doc: doc.id })}
                      aria-current={isSelected ? "true" : undefined}
                      className={`grid grid-cols-[minmax(180px,1fr)_70px_60px_80px_88px] items-center gap-[6px] px-[10px] py-[9px] transition-colors ${
                        isSelected
                          ? "border-[1.5px] border-brand-red bg-surface-alt"
                          : "border-t border-border/60 border-x-[1.5px] border-x-transparent bg-white hover:bg-surface-alt/50"
                      }`}
                    >
                      <span role="cell" className="truncate font-bold text-ink">
                        {doc.title}
                      </span>
                      <span role="cell" className="truncate font-normal text-ink">
                        {doc.doc_type ?? "—"}
                      </span>
                      <span role="cell" className="truncate font-normal text-ink">
                        {formatVersion(doc.version)}
                      </span>
                      <span role="cell" className="truncate font-normal text-ink">
                        {doc.status ?? "—"}
                      </span>
                      <span role="cell" className="truncate font-normal text-ink">
                        {formatShortDate(doc.updated_at)}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          <p className="text-xs text-muted">
            One master copy per document. Folders give one main home; tags give other
            ways to find it.
          </p>
        </section>

        {/* Right: Preview card (220px) */}
        <aside className="flex w-full shrink-0 flex-col gap-2 rounded-[14px] border border-border bg-white p-[14px] lg:w-[220px]">
          <div className="flex h-[90px] w-full items-center justify-center rounded-[12px] border-[1.5px] border-dashed border-border-strong bg-placeholder text-[11px] text-muted">
            Preview
          </div>

          {selectedDoc ? (
            <>
              <h2 className="font-heading text-[14px] font-bold leading-snug text-ink break-words">
                {selectedDoc.title}
              </h2>

              <p className="text-xs text-muted">
                {formatVersion(selectedDoc.version)} · {selectedDoc.status ?? "—"} ·
                Reviewed {formatShortDate(selectedDoc.reviewed_at)}
              </p>

              <p className="text-xs text-muted">
                Owner {selectedDoc.owner_name ?? "—"} · Department{" "}
                {selectedDoc.department_name ?? "—"}
              </p>

              {(selectedDoc.tags.length > 0 || audienceChip) && (
                <div className="flex flex-wrap gap-1">
                  {selectedDoc.tags.map((tag) => (
                    <span key={tag} className={chip}>
                      {tag}
                    </span>
                  ))}
                  {audienceChip && <span className={chip}>{audienceChip}</span>}
                </div>
              )}

              <div className="mt-1 flex flex-col gap-2">
                {driveHref ? (
                  <a
                    href={driveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center rounded-full bg-brand-red px-4 py-[6px] font-heading text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
                  >
                    Open
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="No valid https:// Drive link available"
                    className="inline-flex w-full cursor-not-allowed items-center justify-center rounded-full bg-brand-red px-4 py-[6px] font-heading text-sm font-semibold text-white opacity-50"
                  >
                    Open
                  </button>
                )}

                <button
                  type="button"
                  disabled
                  title="Coming soon"
                  className={`${btnOutlineRed} w-full`}
                >
                  Download
                </button>

                <CopyLinkButton docId={selectedDoc.id} />

                {driveHref ? (
                  <a
                    href={driveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btnOutlineRed} w-full`}
                  >
                    Open in drive
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    title="No valid https:// Drive link available"
                    className={`${btnOutlineRed} w-full`}
                  >
                    Open in drive
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">
              Select a document to view its details.
            </p>
          )}
        </aside>
      </div>
    </PortalShell>
  );
}
