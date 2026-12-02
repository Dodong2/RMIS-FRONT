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

// One export table per category; "All" passes every group, so each project stays under its own category.
export function drillSections(groups: DrillGroup[], noun: string): ExportSection[] {
  return groups.map((g) => ({
    heading: `${noun}: ${g.label} (${g.rows.length} project${g.rows.length === 1 ? "" : "s"})`,
    head: DRILL_HEAD,
    body: g.rows.map(drillCells),
  }));
}

// Task 96: the bar is the current LIB total per funding type, so a project counts only with a LIB amount (same sum).
export function fundingGroups(rows: PerformanceProjectRow[], types: { funding_type: string; label: string }[]): DrillGroup[] {
  return types.map((t) => ({ key: t.funding_type, label: t.label, rows: rows.filter((r) => r.funding_type === t.funding_type && r.approved > 0) }));
}
