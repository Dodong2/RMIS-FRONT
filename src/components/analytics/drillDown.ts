import type { ExportSection } from "../../lib/exportFiles";
import type { PerformanceProjectRow } from "../../types/dashboard";
import { pctText, peso } from "./format";

// Client Tasks 96-98: the six columns of every chart drill-down (screen and export).
export const DRILL_HEAD = ["Project Name", "Approved Budget", "Campus", "College", "Project Leader", "Completion Rate"];

export function drillCells(r: PerformanceProjectRow): string[] {
  return [r.title, peso(r.approved), r.campus || "—", r.college_title || "—", r.leader || "—", pctText(r.physical_pct)];
}

export interface DrillGroup {
  key: string;
  label: string;
  rows: PerformanceProjectRow[];
}

// An extra column after the six, e.g. every SDG of a project (Task 97: a project under several SDGs says so).
export interface DrillExtra {
  head: string;
  cell: (r: PerformanceProjectRow) => string;
}

// One export table per category; "All" passes every group, so each project stays under its own category.
export function drillSections(groups: DrillGroup[], noun: string, extra?: DrillExtra): ExportSection[] {
  return groups.map((g) => ({
    heading: `${noun}: ${g.label} (${g.rows.length} project${g.rows.length === 1 ? "" : "s"})`,
    head: extra ? [...DRILL_HEAD, extra.head] : DRILL_HEAD,
    body: g.rows.map((r) => (extra ? [...drillCells(r), extra.cell(r)] : drillCells(r))),
  }));
}

// Task 96: the bar is the current LIB total per funding type, so a project counts only with a LIB amount (same sum).
export function fundingGroups(rows: PerformanceProjectRow[], types: { funding_type: string; label: string }[]): DrillGroup[] {
  return types.map((t) => ({ key: t.funding_type, label: t.label, rows: rows.filter((r) => r.funding_type === t.funding_type && r.approved > 0) }));
}

// Task 97: a project is under every SDG it is tagged with (same sdgs field the SDG counts read).
export function sdgGroups(rows: PerformanceProjectRow[], nums: number[], labels: Record<number, string>): DrillGroup[] {
  return nums.map((n) => ({
    key: String(n),
    label: labels[n] ? `SDG ${n} — ${labels[n]}` : `SDG ${n}`,
    rows: rows.filter((r) => r.sdgs.includes(n)),
  }));
}

export const sdgList = (r: PerformanceProjectRow) => [...r.sdgs].sort((a, b) => a - b).map((n) => `SDG ${n}`).join(", ") || "—";

// Task 98: one group per RDE Thrust bar, in the bars' order (most projects first), from each row's own rde_thrust.
export function thrustGroups(rows: PerformanceProjectRow[], byThrust: Record<string, number>): DrillGroup[] {
  return Object.entries(byThrust)
    .sort((a, b) => b[1] - a[1])
    .map(([thrust]) => ({ key: thrust, label: thrust, rows: rows.filter((r) => r.rde_thrust === thrust) }));
}
