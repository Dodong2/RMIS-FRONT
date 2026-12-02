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
    ...indicatorParts(criteria).map((part, i, parts) => ({
      heading: `Performance Indicator Scores (0-100, weight in brackets)${parts.length > 1 ? ` (part ${i + 1} of ${parts.length})` : ""} (${count})`,
      head: ["Rank", "NTP", ...part.map((c) => `${c.name} (${((weights[String(c.id)] ?? 0) * 100).toFixed(1)}%)`)],
      body: ranked.map((s) => [
        s.rank,
        projectsById.get(s.project)?.project_code ?? `#${s.project}`,
        ...part.map((c) => to100(s.normalized_scores[String(c.id)] ?? 0)),
      ]),
    })),
  ];
}

// Task 105: at most 10 indicators per table (12 columns), under the export's 20-column limit and readable in a PDF
const INDICATORS_PER_TABLE = 10;

function indicatorParts(criteria: DecisionCriterion[]): DecisionCriterion[][] {
  const parts: DecisionCriterion[][] = [];
  for (let i = 0; i < criteria.length; i += INDICATORS_PER_TABLE) parts.push(criteria.slice(i, i + INDICATORS_PER_TABLE));
  return parts.length ? parts : [[]];
}
