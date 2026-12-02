import type { ProcurementStatus } from "./financial";
import type { LineItemBudget } from "./budget";

export interface ProjectDashboard {
  total_projects: number;
  by_status: Record<string, number>;
  by_funding_type: Record<string, number>;
  by_campus: Record<string, number>;
}

export interface BudgetDashboard {
  project_count: number;
  total_approved: number;
  total_actual: number;
  utilization_pct: number | null;
  /** Current LIB per project in the user's scope (client 2026-10-20: the Dashboard's own rows, not /budgets/). */
  budgets: DashboardBudgetRow[];
}

export type DashboardBudgetRow = Pick<
  LineItemBudget,
  "id" | "project" | "version_number" | "is_current" | "status" | "total_amount" | "exceeds_dry_cap"
>;

export interface ComplianceDashboard {
  ethics_reviews_by_status: Record<string, number>;
  similarity_checks: {
    total: number;
    within_threshold: number;
    over_threshold: number;
  };
  ai_use_declarations: number;
  coi_disclosures_by_status: Record<string, number>;
  misconduct_cases_by_status: Record<string, number>;
}

export interface OutputDashboard {
  publications_by_type: Record<string, number>;
  ip_records_by_status: Record<string, number>;
  creative_works_count: number;
  total_estimated_publication_incentive: number;
  ip_incentive_eligible_count: number;
}

export interface PortfolioCollege {
  college: string;
  code: string;
  title: string;
  campus: string;
  total: number;
  by_status: Record<string, number>;
}

export interface PortfolioDashboard {
  total_projects: number;
  by_priority_area: Record<string, number>;
  by_sdg: Record<string, number>;
  by_college: PortfolioCollege[];
}

export interface AnalyticsScope {
  campus?: string;
  college?: string;
}

export interface PerformanceProjectRow {
  project: number;
  project_code: string;
  title: string;
  priority_area: string;
  status: string;
  funding_type: string;
  team_members: number;
  campus: string;
  college: string;
  college_code: string;
  college_title: string;
  leader_id: number;
  leader: string;
  leader_position: string;
  leader_office: string;
  physical_pct: number | null;
  financial_pct: number | null;
  milestones_done: number;
  milestones_total: number;
  outputs: number;
  approved: number;
  actual: number;
  sdgs: number[];
  rde_thrust: string;
}

export interface PerformanceScore {
  projects: number;
  avg_progress: number;
  utilization: number;
  completed: number;
  outputs: number;
  score: number;
}

export interface PerformanceDashboard {
  weights: { progress: number; utilization: number; completion: number; outputs: number };
  projects: PerformanceProjectRow[];
  monthly_disbursements: { month: string; total: number; count: number }[];
  budget_by_funding_type: { funding_type: string; label: string; total: number }[];
  college_ranking: (PerformanceScore & { campus: string; college: string; code: string; title: string })[];
  campus_ranking: (PerformanceScore & { campus: string })[];
  leader_ranking: (PerformanceScore & { leader_id: number; leader: string; position: string; office: string })[];
}

export interface RdeThrustAlignment {
  by_thrust: Record<string, number>;
  unaligned_count: number;
}

export type PlanningMetric =
  | "completed_projects"
  | "publications"
  | "ip_disclosures"
  | "budget_utilization_pct";

export interface PlanningTarget {
  id: number;
  metric: PlanningMetric;
  campus: string;
  target_year: number;
  target_value: string;
  set_by: number;
  created_at: string;
}

export interface PlanningTargetComparison {
  id: number;
  metric: PlanningMetric;
  campus: string;
  target_year: number;
  target_value: number;
  actual_value: number | null;
  pct_of_target: number | null;
}

export interface AppendixEEntry {
  project_year: number;
  narrative: string;
  expenditure_summary: string;
  submitted_by: number;
  submitted_at: string;
}

export interface AppendixFExport {
  narrative: string;
  submitted_by: number;
  submitted_at: string;
  is_certified: boolean;
  certified_by: number | null;
  certified_at: string | null;
}

export interface AppendixGExport {
  campus: string;
  year: number | null;
  completed_projects: number;
  publications: number;
  ip_records: number;
  creative_works: number;
  monthly_reports_submitted: number;
}

export interface ForecastingDashboard {
  projects_in_scope: number;
  projects_forecasted: number;
  overrun_risk_count: number;
  accuracy: { avg_mae: number | null; avg_rmse: number | null; avg_mape: number | null };
  monthly_forecast: { month: string; predicted: number }[];
  projects: {
    project: number;
    project_code: string;
    title: string;
    run: number;
    run_at: string;
    approved_budget_total: number;
    actual_to_date: number;
    projected_total_at_horizon: number | null;
    is_overrun_risk: boolean | null;
    mae: number | null;
    rmse: number | null;
    mape: number | null;
  }[];
}

export interface FundingAllocationDashboard {
  run: number;
  label: string;
  created_at: string;
  ahp_run: number;
  ranking: {
    rank: number;
    project: number;
    project_code: string;
    title: string;
    composite_score: number;
    decision: "fund" | "defer" | "decline" | null;
    indicative_amount: number | null;
  }[];
  decision_summary: { fund: number; defer: number; decline: number; undecided: number };
  total_indicative_amount: number;
}

export interface TaskDashboardRow {
  project: number;
  project_code: string;
  open: number;
  overdue: number;
  done: number;
}

// GET /api/dashboard/procurement/ (Procurement Officer - LIB dashboard, 2026-10-22). Money comes as decimal strings.
export interface ProcurementDashRow {
  id: number;
  request_no: string;
  project: number;
  project_code: string;
  project_title: string;
  campus: string;
  college: string;
  line_item: number;
  lib_item: string;
  category: "ps" | "mooe" | "co";
  description: string;
  requester: string;
  amount: string;
  status: ProcurementStatus;
  status_label: string;
  remarks: string;
  requested_at: string;
  received_at: string | null;
  completed_at: string | null;
  updated_at: string;
  lib_adjusted: string;
  lib_uncommitted: string;
  available: string;
  exceeds_available: boolean;
  released: string | number;
  processing_days: number | null;
  returned_count: number;
  project_leader: string;
  decided_at: string | null;
}

export interface ProcurementDashEvent {
  id: number;
  procurement: number;
  request_no: string;
  campus: string;
  from_status: ProcurementStatus | "";
  from_label: string;
  to_status: ProcurementStatus;
  to_label: string;
  actor: string;
  actor_role: string;
  remarks: string;
  created_at: string;
}

export interface ProcurementDashboard {
  delay_days: number;
  requests: ProcurementDashRow[];
  events: ProcurementDashEvent[];
}
