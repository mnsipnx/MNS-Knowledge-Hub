"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { staffDashboard, staffDepartmentMap } from "@/lib/content";
import type {
  DashboardDepartment,
  DashboardDepartmentDoc,
} from "@/lib/staff-dashboard";
import { btnOutlineRed, card, chip, chipActive } from "@/lib/ui";

type NodeKey =
  | "design"
  | "plan"
  | "deploy"
  | "operate"
  | "improve"
  | "oversight";

type NodeSpec = {
  key: NodeKey;
  defaultName: string;
  lines: [string] | [string, string];
  aliases: string[];
  x: number;
  y: number;
};

type ResolvedNode = NodeSpec & {
  id: string | null;
  name: string;
  stage: string;
  documentCount: number | null;
  recentDocuments: DashboardDepartmentDoc[];
  radius: number;
  href: string | null;
};

const NODE_SPECS: readonly NodeSpec[] = [
  {
    key: "design",
    defaultName: "Design & Architecture",
    lines: ["Design &", "Architecture"],
    aliases: ["design & architecture", "design"],
    x: 85,
    y: 100,
  },
  {
    key: "plan",
    defaultName: "Project Management",
    lines: ["Project", "Management"],
    aliases: ["project management", "pmo"],
    x: 215,
    y: 250,
  },
  {
    key: "deploy",
    defaultName: "Field Operations",
    lines: ["Field", "Operations"],
    aliases: ["field operations", "field ops"],
    x: 345,
    y: 100,
  },
  {
    key: "operate",
    defaultName: "NOC",
    lines: ["NOC"],
    aliases: [
      "noc",
      "network operations",
      "network operations center",
      "network operations centre",
    ],
    x: 475,
    y: 250,
  },
  {
    key: "improve",
    defaultName: "Service Assurance",
    lines: ["Service", "Assurance"],
    aliases: ["service assurance"],
    x: 590,
    y: 100,
  },
  {
    key: "oversight",
    defaultName: "Quality & Risk",
    lines: ["Quality &", "Risk"],
    aliases: ["quality & risk", "quality, risk & compliance", "risk & quality"],
    x: 345,
    y: 305,
  },
];

const DELIVERY_CHAIN: ReadonlyArray<[NodeKey, NodeKey]> = [
  ["design", "plan"],
  ["plan", "deploy"],
  ["deploy", "operate"],
  ["operate", "improve"],
];

const OVERSIGHT_TARGETS: readonly NodeKey[] = [
  "design",
  "plan",
  "deploy",
  "operate",
  "improve",
];

const EDGE_GAP = 6;

const tileHoverLift =
  "transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_4px_12px_rgba(26,26,26,0.08)] motion-reduce:hover:translate-y-0";

const linkTileFocus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red";

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\band\b/g, "&")
    .replace(/\s+/g, " ");
}

function matchDepartment(
  spec: NodeSpec,
  departments: DashboardDepartment[]
): DashboardDepartment | undefined {
  const exact = departments.find((d) =>
    spec.aliases.includes(normalizeName(d.name))
  );
  if (exact) return exact;

  return departments.find((d) => {
    const norm = normalizeName(d.name);
    return spec.aliases.some(
      (alias) => norm.includes(alias) || alias.includes(norm)
    );
  });
}

function computeNodeRadius(count: number | null): number {
  const capped = Math.min(Math.max(count ?? 0, 0), 6);
  return 20 + 5 * capped;
}

function computeEdgeEndpoints(
  a: { x: number; y: number; radius: number },
  b: { x: number; y: number; radius: number }
): { x1: number; y1: number; x2: number; y2: number } | null {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= a.radius + b.radius + EDGE_GAP * 2) return null;

  const ux = dx / dist;
  const uy = dy / dist;
  return {
    x1: a.x + ux * (a.radius + EDGE_GAP),
    y1: a.y + uy * (a.radius + EDGE_GAP),
    x2: b.x - ux * (b.radius + EDGE_GAP),
    y2: b.y - uy * (b.radius + EDGE_GAP),
  };
}

function formatDocumentCountText(count: number | null): string {
  if (count === null) return staffDashboard.fallbackValue;
  const unit =
    count === 1
      ? staffDashboard.departments.documentSingular
      : staffDashboard.departments.documentPlural;
  return `${count} ${unit}`;
}

function DepartmentTileGrid({
  departments,
}: {
  departments: DashboardDepartment[];
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
      {departments.map((dept) => {
        const countLabel =
          dept.documentCount === null
            ? staffDashboard.fallbackValue
            : String(dept.documentCount);
        const unitLabel =
          dept.documentCount === 1
            ? staffDashboard.departments.documentSingular
            : staffDashboard.departments.documentPlural;

        return (
          <Link
            key={dept.id}
            href={`/staff/documents?dept=${encodeURIComponent(dept.id)}`}
            className={`${card} ${tileHoverLift} ${linkTileFocus} group flex flex-col justify-between`}
          >
            <span className="line-clamp-2 font-sans text-[13px] font-semibold leading-snug text-ink transition-colors group-hover:text-brand-red">
              {dept.name}
            </span>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="font-heading text-[24px] font-extrabold leading-none text-ink tabular-nums">
                {countLabel}
              </span>
              {dept.documentCount !== null && (
                <span className="font-sans text-xs text-muted">
                  {unitLabel}
                </span>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default function DepartmentsNetworkMap({
  departments,
  departmentsError,
}: {
  departments: DashboardDepartment[];
  departmentsError: boolean;
}) {
  const router = useRouter();
  const touchTapRef = useRef(false);

  const nodes = useMemo<ResolvedNode[]>(() => {
    return NODE_SPECS.map((spec) => {
      const matched = matchDepartment(spec, departments);
      const count = matched ? matched.documentCount : 0;
      return {
        ...spec,
        id: matched?.id ?? null,
        name: matched?.name ?? spec.defaultName,
        stage: staffDepartmentMap.stages[spec.key],
        documentCount: count,
        recentDocuments: matched?.recentDocuments ?? [],
        radius: computeNodeRadius(count),
        href: matched
          ? `/staff/documents?dept=${encodeURIComponent(matched.id)}`
          : null,
      };
    });
  }, [departments]);

  const defaultSelectedKey = useMemo<NodeKey>(() => {
    let best = nodes[0];
    for (const node of nodes) {
      if ((node.documentCount ?? -1) > (best.documentCount ?? -1)) {
        best = node;
      }
    }
    return best.key;
  }, [nodes]);

  const [selectedKey, setSelectedKey] = useState<NodeKey>(defaultSelectedKey);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const nodeByKey = useMemo(
    () => new Map<NodeKey, ResolvedNode>(nodes.map((n) => [n.key, n])),
    [nodes]
  );

  const activeNode = nodeByKey.get(selectedKey) ?? nodes[0];
  const oversightNode = nodeByKey.get("oversight")!;

  const canRenderMap = !departmentsError && departments.length > 0;
  const activeCount = activeNode.documentCount ?? 0;

  return (
    <div aria-labelledby="dashboard-departments-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="dashboard-departments-heading"
          className="font-heading text-[20px] font-bold text-ink"
        >
          {staffDashboard.departments.title}
        </h2>

        {canRenderMap && (
          <div
            role="group"
            aria-label={staffDepartmentMap.viewToggleAriaLabel}
            className="hidden items-center gap-1 md:inline-flex"
          >
            <button
              type="button"
              aria-pressed={viewMode === "map"}
              onClick={() => setViewMode("map")}
              className={
                viewMode === "map"
                  ? `${chipActive} cursor-pointer`
                  : `${chip} cursor-pointer hover:border-border-strong hover:text-ink`
              }
            >
              {staffDepartmentMap.viewMap}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={
                viewMode === "list"
                  ? `${chipActive} cursor-pointer`
                  : `${chip} cursor-pointer hover:border-border-strong hover:text-ink`
              }
            >
              {staffDepartmentMap.viewList}
            </button>
          </div>
        )}
      </div>

      {departmentsError ? (
        <div className={`${card} mt-3`}>
          <p className="font-sans text-sm text-muted">
            {staffDashboard.departments.unavailable}
          </p>
        </div>
      ) : departments.length === 0 ? (
        <div className={`${card} mt-3`}>
          <p className="font-sans text-sm text-muted">
            {staffDashboard.departments.empty}
          </p>
        </div>
      ) : (
        <>
          {/* Below md: always render the original tile grid */}
          <div className="mt-3 md:hidden">
            <DepartmentTileGrid departments={departments} />
          </div>

          {/* md and above: interactive network map (or list view on toggle) */}
          <div className="mt-3 hidden md:block">
            {viewMode === "list" ? (
              <DepartmentTileGrid departments={departments} />
            ) : (
              <div>
                <div className={card}>
                  {/* Interactive Network SVG */}
                  <div className="pb-3">
                    <svg
                      viewBox="0 0 680 375"
                      role="group"
                      aria-label={staffDepartmentMap.ariaLabel}
                      className="block h-auto w-full overflow-visible select-none"
                    >
                      <defs>
                        <marker
                          id="dept-chain-arrow"
                          viewBox="0 0 10 10"
                          refX="8.5"
                          refY="5"
                          markerWidth="6.5"
                          markerHeight="6.5"
                          orient="auto"
                        >
                          <path
                            d="M 1.5 1.5 L 8.5 5 L 1.5 8.5"
                            fill="none"
                            stroke="#e60000"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </marker>
                      </defs>

                      {/* Oversight links from Quality & Risk to the other five */}
                      <g aria-hidden="true">
                        {OVERSIGHT_TARGETS.map((targetKey) => {
                          const target = nodeByKey.get(targetKey);
                          if (!target) return null;
                          const pts = computeEdgeEndpoints(
                            oversightNode,
                            target
                          );
                          if (!pts) return null;
                          return (
                            <line
                              key={`oversight-${targetKey}`}
                              x1={pts.x1}
                              y1={pts.y1}
                              x2={pts.x2}
                              y2={pts.y2}
                              stroke="var(--color-border-strong)"
                              strokeWidth="1.2"
                              strokeDasharray="4 5"
                              strokeLinecap="round"
                            />
                          );
                        })}
                      </g>

                      {/* Primary delivery chain links */}
                      <g aria-hidden="true">
                        {DELIVERY_CHAIN.map(([fromKey, toKey]) => {
                          const from = nodeByKey.get(fromKey);
                          const to = nodeByKey.get(toKey);
                          if (!from || !to) return null;
                          const pts = computeEdgeEndpoints(from, to);
                          if (!pts) return null;
                          return (
                            <line
                              key={`chain-${fromKey}-${toKey}`}
                              x1={pts.x1}
                              y1={pts.y1}
                              x2={pts.x2}
                              y2={pts.y2}
                              stroke="#e60000"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeDasharray="6 8"
                              markerEnd="url(#dept-chain-arrow)"
                              className="dept-chain-link"
                            />
                          );
                        })}
                      </g>

                      {/* Six department nodes */}
                      {nodes.map((node) => {
                        const count = node.documentCount;
                        const hasDocs = count !== null && count > 0;
                        const isSelected = node.key === activeNode.key;
                        const countDisplay =
                          count === null
                            ? staffDashboard.fallbackValue
                            : String(count);
                        const ariaLabel = `${node.name}, ${formatDocumentCountText(count)}`;

                        return (
                          <g
                            key={node.key}
                            transform={`translate(${node.x} ${node.y})`}
                            role={node.href ? "link" : "button"}
                            tabIndex={0}
                            aria-label={ariaLabel}
                            data-active={isSelected ? "true" : undefined}
                            className="dept-node"
                            onMouseEnter={() => setSelectedKey(node.key)}
                            onFocus={() => setSelectedKey(node.key)}
                            onPointerDown={(e) => {
                              touchTapRef.current = e.pointerType === "touch";
                            }}
                            onClick={() => {
                              if (
                                touchTapRef.current &&
                                selectedKey !== node.key
                              ) {
                                setSelectedKey(node.key);
                                return;
                              }
                              setSelectedKey(node.key);
                              if (node.href) {
                                router.push(node.href);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                setSelectedKey(node.key);
                                if (node.href) {
                                  router.push(node.href);
                                }
                              } else if (e.key === " ") {
                                e.preventDefault();
                                setSelectedKey(node.key);
                              }
                            }}
                          >
                            {/* Scaled node body */}
                            <g className="dept-node-body">
                              {hasDocs && (
                                <circle
                                  r={node.radius}
                                  fill="none"
                                  stroke="#e60000"
                                  strokeWidth="1.5"
                                  className="dept-node-halo"
                                />
                              )}

                              <circle
                                r={node.radius + 4}
                                fill="none"
                                stroke="#e60000"
                                strokeWidth="2"
                                className="dept-node-focus-ring"
                              />

                              <circle r={node.radius} fill="#ffffff" />

                              {hasDocs ? (
                                <circle
                                  r={node.radius}
                                  fill="rgba(230, 0, 0, 0.1)"
                                  stroke="#e60000"
                                  strokeWidth={isSelected ? 2.5 : 2}
                                />
                              ) : (
                                <circle
                                  r={node.radius}
                                  fill="#ffffff"
                                  stroke={
                                    isSelected
                                      ? "var(--color-ink)"
                                      : "var(--color-border-strong)"
                                  }
                                  strokeWidth={isSelected ? 2 : 1.75}
                                  strokeDasharray="4 4"
                                />
                              )}

                              <text
                                x="0"
                                y="0"
                                textAnchor="middle"
                                dominantBaseline="central"
                                className={`font-heading font-extrabold ${
                                  hasDocs ? "fill-ink" : "fill-muted"
                                }`}
                                style={{ fontSize: hasDocs ? "16px" : "14px" }}
                              >
                                {countDisplay}
                              </text>
                            </g>

                            {/* Two-line department name beneath node */}
                            <text
                              x="0"
                              y={node.radius + 15}
                              textAnchor="middle"
                              className={`font-sans font-semibold ${
                                isSelected ? "fill-ink" : "fill-copy"
                              }`}
                              style={{ fontSize: "11.5px" }}
                            >
                              {node.lines.map((line, idx) => (
                                <tspan
                                  key={line}
                                  x="0"
                                  dy={idx === 0 ? 0 : 13}
                                >
                                  {line}
                                </tspan>
                              ))}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Info panel for the active/selected node */}
                  <div className="mt-3 border-t border-border pt-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <h3 className="truncate font-heading text-[16px] font-bold text-ink">
                          {activeNode.name}
                        </h3>
                        <span className={`${chip} shrink-0`}>
                          {activeNode.stage}
                        </span>
                        <span className="shrink-0 font-sans text-xs font-semibold text-muted tabular-nums">
                          {formatDocumentCountText(activeNode.documentCount)}
                        </span>
                      </div>

                      {activeNode.href && (
                        <Link
                          href={activeNode.href}
                          className={`${btnOutlineRed} shrink-0 text-xs`}
                        >
                          {staffDepartmentMap.openInDocuments}
                        </Link>
                      )}
                    </div>

                    <div className="mt-2.5 flex min-h-[44px] flex-col justify-center">
                      {activeNode.documentCount === null ? (
                        <p className="font-sans text-sm text-muted">
                          {staffDashboard.departments.unavailable}
                        </p>
                      ) : activeCount === 0 ? (
                        <p className="font-sans text-sm text-muted">
                          {staffDepartmentMap.emptyNode}
                        </p>
                      ) : activeNode.recentDocuments[0] ? (
                        <div>
                          <p className="font-heading text-[10px] font-bold uppercase tracking-[0.08em] text-muted">
                            {staffDepartmentMap.latestHeading}
                          </p>
                          <Link
                            href={`/staff/documents?doc=${encodeURIComponent(activeNode.recentDocuments[0].id)}`}
                            className={`${linkTileFocus} group mt-1 flex items-center gap-2 rounded-md py-0.5 font-sans text-[13px] font-semibold text-copy transition-colors hover:text-brand-red`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red"
                            />
                            <span className="truncate">
                              {activeNode.recentDocuments[0].title}
                            </span>
                          </Link>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Short text legend under the map */}
                <p className="mt-2.5 font-sans text-xs leading-relaxed text-muted">
                  {staffDepartmentMap.legend.join(" · ")}
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
