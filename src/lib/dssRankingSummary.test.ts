import { describe, expect, it } from "vitest";
import type { DecisionCriterion, ProjectScore } from "../types/decisionSupport";
import type { Project } from "../types/research";
import { fullRankingSummary } from "./dssRankingSummary";

const criterion = (id: number, name: string) => ({ id, name }) as DecisionCriterion;
const score = (project: number, rank: number, composite: number, normalized: Record<string, number>): ProjectScore => ({
  id: project, run: 7, project, raw_scores: {}, normalized_scores: normalized, composite_score: composite, rank,
});
const project = (id: number, over: Partial<Project> = {}) =>
  ({ id, title: `Project ${id}`, project_code: `NTP-${id}`, campus: "Sta. Cruz", college: "CCS - College of Computer Studies",
    lead_detail: { id: 1, email: "lead@lspu.edu.ph", full_name: "Juan Dela Cruz" }, ...over }) as Project;

describe("DSS Full Ranking Summary (client Task 99)", () => {
  const criteria = [criterion(1, "Budget"), criterion(2, "Compliance")];
  const weights = { "1": 0.6, "2": 0.4 };
  const grade = (t: number) => (t >= 65 ? "Good" : "Critical");

  it("lists every ranked project of the run in rank order with its saved scores, score and grade", () => {
    const scores = [score(2, 2, 0.28, { "1": 0.2, "2": 0.4 }), score(1, 1, 0.684, { "1": 0.37, "2": 0.5 })];
    const projects = new Map([[1, project(1)], [2, project(2, { campus: "", college: "", lead_detail: { id: 2, email: "x@lspu.edu.ph" } })]]);

    const [ranking, indicators] = fullRankingSummary(scores, criteria, weights, projects, grade);

    expect(ranking.heading).toBe("Full Ranking Summary (2 ranked projects)");
    expect(ranking.head).toEqual(["Rank", "Project Name", "Campus", "College", "Project Leader", "DSS Score", "Grade"]);
    expect(ranking.body).toEqual([
      [1, "Project 1 (NTP-1)", "Sta. Cruz", "CCS - College of Computer Studies", "Juan Dela Cruz", "68/100", "Good"],
      [2, "Project 2 (NTP-2)", "—", "—", "x@lspu.edu.ph", "28/100", "Critical"],
    ]);
    expect(indicators.head).toEqual(["Rank", "NTP", "Budget (60.0%)", "Compliance (40.0%)"]);
    expect(indicators.body).toEqual([[1, "NTP-1", 37, 50], [2, "NTP-2", 20, 40]]);
  });

  it("splits the indicator scores into tables of 10 indicators, each with Rank and NTP (Task 105)", () => {
    const many = Array.from({ length: 23 }, (_, i) => criterion(i + 1, `I${i + 1}`));
    const sections = fullRankingSummary([score(1, 1, 0.5, { "23": 0.9 })], many, {}, new Map([[1, project(1)]]), grade);
    expect(sections.map((s) => [s.heading.split(" (0-100")[0], s.head.length])).toEqual([
      ["Full Ranking Summary (1 ranked project)", 7],
      ["Performance Indicator Scores", 12],
      ["Performance Indicator Scores", 12],
      ["Performance Indicator Scores", 5],
    ]);
    expect(sections[3].heading).toContain("(part 3 of 3)");
    expect(sections[3].head.slice(0, 3)).toEqual(["Rank", "NTP", "I21 (0.0%)"]);
    expect(sections[3].body).toEqual([[1, "NTP-1", 0, 0, 90]]);
    expect(sections.every((s) => s.head.length <= 20)).toBe(true);
  });

  it("keeps a ranked project the user's project list does not have, with its scores", () => {
    const [ranking, indicators] = fullRankingSummary([score(9, 1, 0.5, { "1": 0.5 })], criteria, weights, new Map(), grade);
    expect(ranking.body).toEqual([[1, "Project #9", "—", "—", "—", "50/100", "Critical"]]);
    expect(indicators.body).toEqual([[1, "#9", 50, 0]]);
  });
});
