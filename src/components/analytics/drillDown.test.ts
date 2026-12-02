import { describe, expect, it } from "vitest";
import type { PerformanceProjectRow } from "../../types/dashboard";
import { DRILL_HEAD, drillCells, drillSections, fundingGroups, sdgGroups, sdgList, thrustGroups } from "./drillDown";

const row = (over: Partial<PerformanceProjectRow>): PerformanceProjectRow => ({
  project: 1, project_code: "NTP-1", title: "Project A", priority_area: "", status: "active", funding_type: "external",
  team_members: 0, campus: "Sta. Cruz", college: "CCS — College of Computer Studies", college_code: "CCS",
  college_title: "College of Computer Studies", leader_id: 9, leader: "Juan Dela Cruz", leader_position: "", leader_office: "",
  physical_pct: 66.6, financial_pct: null, milestones_done: 2, milestones_total: 3, outputs: 0, approved: 1250000, actual: 0, sdgs: [], rde_thrust: "",
  ...over,
});

describe("Analytics drill-down (client Tasks 96-98)", () => {
  it("shows the six requested columns for a project", () => {
    expect(DRILL_HEAD).toEqual(["Project Name", "Approved Budget", "Campus", "College", "Project Leader", "Completion Rate"]);
    expect(drillCells(row({}))).toEqual(["Project A", "₱1,250,000", "Sta. Cruz", "College of Computer Studies", "Juan Dela Cruz", "67%"]);
  });

  it("shows a dash for a missing campus, college, leader or completion rate", () => {
    expect(drillCells(row({ campus: "", college_title: "", leader: "", physical_pct: null }))).toEqual(["Project A", "₱1,250,000", "—", "—", "—", "—"]);
  });

  it("lists a funding type's projects with a LIB amount only, so they add up to the bar", () => {
    const rows = [
      row({ project: 1, funding_type: "external", approved: 300 }),
      row({ project: 2, funding_type: "external", approved: 0 }),
      row({ project: 3, funding_type: "institutional", approved: 500 }),
    ];
    const groups = fundingGroups(rows, [
      { funding_type: "external", label: "Externally-Funded" },
      { funding_type: "institutional", label: "Institutional (LSPU-Funded)" },
    ]);
    expect(groups.map((g) => [g.label, g.rows.map((r) => r.project)])).toEqual([
      ["Externally-Funded", [1]],
      ["Institutional (LSPU-Funded)", [3]],
    ]);
  });

  it("exports one table per category with its project count", () => {
    const sections = drillSections([{ key: "a", label: "SDG 4", rows: [row({})] }, { key: "b", label: "SDG 9", rows: [] }], "SDG");
    expect(sections.map((s) => [s.heading, s.body.length])).toEqual([["SDG: SDG 4 (1 project)", 1], ["SDG: SDG 9 (0 projects)", 0]]);
    expect(sections[0].head).toBe(DRILL_HEAD);
  });

  it("puts a project under every SDG it is tagged with and names all its SDGs in the export (Task 97)", () => {
    const rows = [row({ project: 1, sdgs: [9, 4] }), row({ project: 2, sdgs: [4] }), row({ project: 3, sdgs: [] })];
    const groups = sdgGroups(rows, [4, 9, 17], { 4: "Quality Education" });
    expect(groups.map((g) => [g.label, g.rows.map((r) => r.project)])).toEqual([
      ["SDG 4 — Quality Education", [1, 2]],
      ["SDG 9", [1]],
      ["SDG 17", []],
    ]);
    const all = drillSections(groups, "SDG", { head: "Aligned SDGs", cell: sdgList });
    expect(all[0].head.at(-1)).toBe("Aligned SDGs");
    expect(all[0].body.map((r) => r.at(-1))).toEqual(["SDG 4, SDG 9", "SDG 4"]);
    expect(sdgList(rows[2])).toBe("—");
  });

  it("groups projects by their own RDE Thrust in the bars' order (Task 98)", () => {
    const rows = [
      row({ project: 1, rde_thrust: "2 - Natural Resources" }),
      row({ project: 2, rde_thrust: "1 - Computing" }),
      row({ project: 3, rde_thrust: "1 - Computing" }),
      row({ project: 4, rde_thrust: "" }),
    ];
    const groups = thrustGroups(rows, { "2 - Natural Resources": 1, "1 - Computing": 2 });
    expect(groups.map((g) => [g.label, g.rows.map((r) => r.project)])).toEqual([
      ["1 - Computing", [2, 3]],
      ["2 - Natural Resources", [1]],
    ]);
  });
});
