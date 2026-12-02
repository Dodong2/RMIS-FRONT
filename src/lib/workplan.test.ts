import { describe, expect, it } from "vitest";
import { activityTaskCompletion, ganttQuarters, milestoneProgress, projectsByLeader, backFromWorkPlanParams, openWorkPlanParams } from "./workplan";
import type { TaskStatus } from "../types/personnel";

const task = (assignee: number, status: TaskStatus, milestone: number | null = 1) => ({ assignee, status, milestone });

describe("activityTaskCompletion", () => {
  it("is the share of the person's activity tasks that are done", () => {
    const tasks = [task(7, "done"), task(7, "done"), task(7, "in_progress"), task(8, "done")];
    expect(activityTaskCompletion(tasks, 7)).toEqual({ done: 2, total: 3, pct: 67 });
  });

  it("ignores tasks not under an activity", () => {
    expect(activityTaskCompletion([task(7, "done", null), task(7, "pending")], 7)).toEqual({ done: 0, total: 1, pct: 0 });
  });

  it("is 0 of 0 when nothing is assigned", () => {
    expect(activityTaskCompletion([task(8, "done")], 7)).toEqual({ done: 0, total: 0, pct: 0 });
  });
});

describe("ganttQuarters", () => {
  const labels = (start: string, end: string) => ganttQuarters(start, end).map((q) => q.label);

  it("is Q1-Q4 for a one-year project", () => {
    expect(labels("2026-01-01", "2026-12-31")).toEqual(["Q1", "Q2", "Q3", "Q4"]);
  });

  it("is every project year's quarters for a two-year project (client 2026-10-24, FRN-2026-005)", () => {
    expect(labels("2026-11-01", "2028-11-01")).toEqual(["Y1 Q1", "Y1 Q2", "Y1 Q3", "Y1 Q4", "Y2 Q1", "Y2 Q2", "Y2 Q3", "Y2 Q4"]);
  });

  it("counts project years from the start date, not calendar years", () => {
    const quarters = ganttQuarters("2026-11-01", "2028-11-01");
    expect(quarters[1].pct).toBeCloseTo((Date.UTC(2027, 1, 1) - Date.UTC(2026, 10, 1)) / (Date.UTC(2028, 10, 1) - Date.UTC(2026, 10, 1)) * 100);
    expect(quarters[4].pct).toBeCloseTo((Date.UTC(2027, 10, 1) - Date.UTC(2026, 10, 1)) / (Date.UTC(2028, 10, 1) - Date.UTC(2026, 10, 1)) * 100);
  });

  it("starts at 0% and stays inside the chart", () => {
    const pcts = ganttQuarters("2026-11-01", "2028-11-01").map((q) => q.pct);
    expect(pcts[0]).toBe(0);
    expect(Math.max(...pcts)).toBeLessThan(100);
  });

  it("adds a partial last quarter", () => {
    expect(labels("2026-01-01", "2027-02-15")).toEqual(["Y1 Q1", "Y1 Q2", "Y1 Q3", "Y1 Q4", "Y2 Q1"]);
  });

  it("keeps month-end starts on the month's last day, leap year included", () => {
    expect(ganttQuarters("2027-11-30", "2028-11-29").length).toBe(4);
    expect(ganttQuarters("2027-11-30", "2028-11-29")[1].pct).toBeCloseTo((Date.UTC(2028, 1, 29) - Date.UTC(2027, 10, 30)) / (Date.UTC(2028, 10, 29) - Date.UTC(2027, 10, 30)) * 100);
  });

  it("is empty without a valid range", () => {
    expect(ganttQuarters("", "2026-12-31")).toEqual([]);
    expect(ganttQuarters("2026-12-31", "2026-01-01")).toEqual([]);
  });
});

describe("milestoneProgress (Task 65-D, Closure Deliverables)", () => {
  it("counts done milestones and averages their task-based %", () => {
    expect(milestoneProgress([
      { status: "done", progress_pct: 100 },
      { status: "in_progress", progress_pct: 50 },
      { status: "pending", progress_pct: 0 },
      { status: "pending", progress_pct: 25 },
    ])).toEqual({ done: 1, total: 4, avg: 44 });
  });

  it("is null when the project has no milestones", () => {
    expect(milestoneProgress([])).toBeNull();
  });
});

describe("projectsByLeader (Milestone Management, client Task 92)", () => {
  const lead = (id: number, full_name: string) => ({ id, email: `${id}@x.ph`, full_name });
  const proj = (id: number, title: string, leader: ReturnType<typeof lead> | null) => ({ id, title, project_code: `SIN-${id}`, lead_detail: leader });
  const ana = lead(1, "Ana Cruz");
  const ben = lead(2, "Ben Reyes");
  const list = [proj(10, "Vetiver Study", ben), proj(11, "Indigenous Vegetables", ana), proj(12, "Smart Hydroponics", ana), proj(13, "No Leader", null)];

  it("groups projects under their leader, leaders sorted by name", () => {
    const g = projectsByLeader(list, "");
    expect(g.map((x) => x.leader.full_name)).toEqual(["Ana Cruz", "Ben Reyes"]);
    expect(g[0].projects.map((p) => p.id)).toEqual([11, 12]);
  });

  it("search matches the project title or NTP and drops leaders with no match", () => {
    expect(projectsByLeader(list, "hydro").map((x) => [x.leader.id, x.projects.map((p) => p.id)])).toEqual([[1, [12]]]);
    expect(projectsByLeader(list, "sin-10")[0].projects.map((p) => p.id)).toEqual([10]);
  });
});

describe("Work Plans back from Milestone Management (Task 104)", () => {
  it("returns to Milestone Management with the leader and the opened project picked", () => {
    const opened = openWorkPlanParams(new URLSearchParams("tab=milestones&status=pending"), 42, 7);
    expect(opened.toString()).toBe("tab=milestones&status=pending&project=42&leader=7");
    expect(backFromWorkPlanParams(opened).toString()).toBe("tab=milestones&status=pending&leader=7&pick=42");
  });

  it("still returns to the Work Plan list when opened from there", () => {
    expect(backFromWorkPlanParams(new URLSearchParams("project=42")).toString()).toBe("");
  });
});
