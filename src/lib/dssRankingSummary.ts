import type { ExportSection } from "./exportFiles";
import type { DecisionCriterion, ProjectScore } from "../types/decisionSupport";
import type { Project } from "../types/research";

const to100 = (v: number) => Math.round(v * 100);

/**
 * Client Task 99: every ranked project of the selected scoring run, as saved by the backend (rank, normalized
 * indicator scores, composite). Nothing is recalculated; scores show 0-100 like the ranking cards, and the grade
 * comes from the page's own grade bands. A project outside the user's project list keeps its scores with "—" details.
 */
export function fullRankingSummary(
  scores: ProjectScore[],
  criteria: DecisionCriterion[],
  weights: Record<string, number>,
  projectsById: Map<number, Project>,
  gradeOf: (score100: number) => string,
): ExportSection[] {
  const ranked = [...scores].sort((a, b) => a.rank - b.rank);
  const count = `${ranked.length} ranked project${ranked.length === 1 ? "" : "s"}`;
  // Two tables so the PDF stays readable with many indicators; both list every ranked project by Rank.
  return [
    {
      heading: `Full Ranking Summary (${count})`,
      head: ["Rank", "Project Name", "Campus", "College", "Project Leader", "DSS Score", "Grade"],
      body: ranked.map((s) => {
        const p = projectsById.get(s.project);
        const total = to100(s.composite_score);
        return [
          s.rank,
          p ? `${p.title} (${p.project_code})` : `Project #${s.project}`,
          p?.campus || "—",
          p?.college || "—",
          p?.lead_detail?.full_name || p?.lead_detail?.email || "—",
          `${total}/100`,
          gradeOf(total),
        ];
      }),
    },
    {
      heading: `Performance Indicator Scores (0-100, weight in brackets) (${count})`,
      head: ["Rank", "NTP", ...criteria.map((c) => `${c.name} (${((weights[String(c.id)] ?? 0) * 100).toFixed(1)}%)`)],
      body: ranked.map((s) => [
        s.rank,
        projectsById.get(s.project)?.project_code ?? `#${s.project}`,
        ...criteria.map((c) => to100(s.normalized_scores[String(c.id)] ?? 0)),
      ]),
    },
  ];
}
