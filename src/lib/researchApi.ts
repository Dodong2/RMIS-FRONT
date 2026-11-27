import type { ExcelReviewIssue } from "./excelReview";
import type { RegistrationPayload } from "./registrationDraft";
import { apiClient, idempotent } from "./apiClient";
import { downloadReport } from "./reportsApi";
import type { AdminChoice, AdminChoiceInput, AdminChoiceKind, Milestone, MilestoneChange, MilestoneChangeField, MilestoneChangePage, MilestoneChangeParams, Program, Project, ProjectEndorser, ProjectHistoryEvent, ProjectStatusHistory, ProjectTeamMember, Study, TargetBeneficiary, LibImportRow, WorkPlanImportRow } from "../types/research";
import type { AdminUser } from "../types/auth";
import type { LibAllocation, LineItemBudget } from "../types/budget";


/** A draft LIB line item as registration sends it (POST projects/ line_items, POST projects/<id>/lib/). */
export type LibLineInput = {
  category: string;
  description: string;
  fiscal_year: number | null;
  unit: string;
  quantity: string;
  unit_cost: string;
  allocations?: LibAllocation[];
};

export const researchApi = {
  getChoices: async (kind: AdminChoiceKind): Promise<AdminChoice[]> => {
    const { data } = await apiClient.get(`/api/${kind}/`);
    return data;
  },
  createChoice: async (kind: AdminChoiceKind, input: AdminChoiceInput): Promise<AdminChoice> => {
    const { data } = await apiClient.post(`/api/${kind}/`, input);
    return data;
  },
  updateChoice: async (kind: AdminChoiceKind, id: number, input: AdminChoiceInput): Promise<AdminChoice> => {
    const { data } = await apiClient.patch(`/api/${kind}/${id}/`, input);
    return data;
  },
  deleteChoice: async (kind: AdminChoiceKind, id: number): Promise<void> => {
    await apiClient.delete(`/api/${kind}/${id}/`);
  },
  getPrograms: async (): Promise<Program[]> => {
    const { data } = await apiClient.get("/api/programs/");
    return data;
  },
  createProgram: async (payload: {
    title: string;
    funding_type: string;
    rde_thrust?: string;
    rde_priority?: string;
    lead: number;
    start_date?: string;
  }): Promise<Program> => {
    const { data } = await apiClient.post("/api/programs/", payload);
    return data;
  },
  getProjects: async (): Promise<Project[]> => {
    const { data } = await apiClient.get("/api/projects/");
    return data;
  },
  getProject: async (id: number): Promise<Project> => {
    const { data } = await apiClient.get(`/api/projects/${id}/`);
    return data;
  },
  createProject: async (payload: {
    program: number | null;
    title: string;
    funding_type: string;
    ntp_number: string;
    ntp_date?: string;
    toe_signed_date?: string;
    is_dry_research: boolean | null;
    lead: number;
    start_date?: string;
    target_end_date?: string;
    rde_thrust?: string;
    rde_priority?: string;
    sdgs: number[];
    sectors: string[];
    sector_other?: string;
    is_continuing?: boolean;
    continuing_year?: number;
    research_type?: string;
    research_priority_area?: string;
    research_typology?: string[];
    campus?: string;
    college?: string;
    implementing_unit?: string;
    cooperating_agencies?: string;
    total_cost?: string;
    lead_gender?: string;
    contact_number?: string;
    background?: string;
    objectives?: string;
    methodology?: string;
    socio_economic_significance?: string;
    monitoring_evaluation?: string;
    references?: string;
    description?: string;
    expected_outcomes?: string;
    expected_impacts?: string;
    proposal_submitted_on?: string;
    proposal_reviewed_on?: string;
    proposal_approved_on?: string;
    reviewing_body?: string;
    endorsed_by_dean?: string;
    endorsed_by_dean_on?: string;
    noted_by_rds_director?: string;
    noted_by_rds_director_on?: string;
    recommended_by_campus_director?: string;
    recommended_by_campus_director_on?: string;
    recommended_by_vprde?: string;
    recommended_by_vprde_on?: string;
    approved_by_president?: string;
    // Client 2026-10-29 (Task 4): the form's tables, saved with the project all-or-nothing
    team?: { member_role: string; name: string; gender?: string; user: number | null }[];
    studies?: { title: string }[];
    outputs?: { category: string; description: string; target_count: number }[];
    beneficiaries?: { group: string; description: string; total: number }[];
    milestones?: { title: string; start_date?: string; target_date: string }[];
    endorsers?: Omit<ProjectEndorser, "id" | "project">[];
    line_items?: LibLineInput[];
  }, idempotencyKey?: string): Promise<Project> => {
    const { data } = await apiClient.post("/api/projects/", payload, idempotent(idempotencyKey));
    return data;
  },
  isProjectCodeAvailable: async (code: string): Promise<boolean> => {
    const { data } = await apiClient.get("/api/projects/code-available/", { params: { code } });
    return data.available;
  },
  downloadImportTemplate: () =>
    downloadReport("/api/projects/import-template/", {}, "rmis_project_registration_template.xlsx"),
  downloadWorkPlanTemplate: () => downloadReport("/api/projects/work-plan-template/", {}, "rmis_work_plan_template.xlsx"),
  /** Upload via Excel review (client Task 45, ?review=1): the workbook as Manual Entry's draft plus its issues; nothing is
   * saved. A file that can't be read is a 400 {errors}. Registering then goes through createProject like Manual Entry. */
  reviewImport: async (file: File, onProgress?: (percent: number) => void): Promise<{ draft: RegistrationPayload; issues: ExcelReviewIssue[] }> => {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.post("/api/projects/import/", form, {
      params: { review: 1 },
      onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
    });
    return data;
  },
  downloadLibTemplate: (startDate: string, targetEndDate: string) =>
    downloadReport("/api/projects/lib-template/", { start_date: startDate, target_end_date: targetEndDate }, "rmis_lib_template.xlsx"),
  parseLib: async (file: File, startDate: string, targetEndDate: string): Promise<LibImportRow[]> => {
    const form = new FormData();
    form.append("file", file);
    form.append("start_date", startDate);
    form.append("target_end_date", targetEndDate);
    const { data } = await apiClient.post("/api/projects/parse-lib/", form);
    return data.rows;
  },
  parseWorkPlan: async (file: File): Promise<WorkPlanImportRow[]> => {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.post("/api/projects/import-work-plan/", form);
    return data.rows;
  },
  getTeamMembers: async (projectId: number): Promise<ProjectTeamMember[]> => {
    const { data } = await apiClient.get("/api/project-team/", { params: { project: projectId } });
    return data;
  },
  createTeamMember: async (payload: {
    project: number;
    member_role: string;
    name: string;
    gender?: string;
    user?: number | null;
  }): Promise<ProjectTeamMember> => {
    const { data } = await apiClient.post("/api/project-team/", payload);
    return data;
  },
  updateTeamMember: async (id: number, payload: Partial<{ member_role: string; name: string; gender: string; user: number | null }>): Promise<ProjectTeamMember> => {
    const { data } = await apiClient.patch(`/api/project-team/${id}/`, payload);
    return data;
  },
  deleteTeamMember: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/project-team/${id}/`);
  },
  createProjectLib: async (
    projectId: number,
    lineItems: LibLineInput[],
    idempotencyKey?: string,
  ): Promise<LineItemBudget> => {
    const { data } = await apiClient.post(`/api/projects/${projectId}/lib/`, { line_items: lineItems }, idempotent(idempotencyKey));
    return data;
  },
  getEndorsers: async (projectId: number): Promise<ProjectEndorser[]> => {
    const { data } = await apiClient.get("/api/project-endorsers/", { params: { project: projectId } });
    return data;
  },
  createEndorser: async (payload: Omit<ProjectEndorser, "id">): Promise<ProjectEndorser> => {
    const { data } = await apiClient.post("/api/project-endorsers/", payload);
    return data;
  },
  updateEndorser: async (id: number, payload: Partial<Pick<ProjectEndorser, "name" | "designation" | "signed_on">>): Promise<ProjectEndorser> => {
    const { data } = await apiClient.patch(`/api/project-endorsers/${id}/`, payload);
    return data;
  },
  deleteEndorser: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/project-endorsers/${id}/`);
  },
  getBeneficiaries: async (projectId: number): Promise<TargetBeneficiary[]> => {
    const { data } = await apiClient.get("/api/target-beneficiaries/", { params: { project: projectId } });
    return data;
  },
  createBeneficiary: async (payload: {
    project: number;
    group: string;
    description?: string;
    total: number;
  }): Promise<TargetBeneficiary> => {
    const { data } = await apiClient.post("/api/target-beneficiaries/", payload);
    return data;
  },
  updateBeneficiary: async (id: number, payload: Partial<Pick<TargetBeneficiary, "group" | "description" | "total">>): Promise<TargetBeneficiary> => {
    const { data } = await apiClient.patch(`/api/target-beneficiaries/${id}/`, payload);
    return data;
  },
  deleteBeneficiary: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/target-beneficiaries/${id}/`);
  },
  getStudies: async (projectId: number): Promise<Study[]> => {
    const { data } = await apiClient.get(`/api/studies/?project=${projectId}`);
    return data;
  },
  createStudy: async (payload: { project: number; title: string; lead?: number | null }): Promise<Study> => {
    const { data } = await apiClient.post("/api/studies/", payload);
    return data;
  },
  updateStudy: async (id: number, payload: { title: string }): Promise<Study> => {
    const { data } = await apiClient.patch(`/api/studies/${id}/`, payload);
    return data;
  },
  getMilestones: async (projectId?: number, opts: { delayed?: boolean } = {}): Promise<Milestone[]> => {
    const { data } = await apiClient.get("/api/milestones/", {
      params: { ...(projectId ? { project: projectId } : {}), ...(opts.delayed ? { delayed: "true" } : {}) },
    });
    return data;
  },
  createMilestone: async (payload: {
    project: number;
    title: string;
    target_date: string;
    start_date?: string;
    objective?: string;
    deliverable?: string;
    responsible?: number | null;
    remarks?: string;
  }): Promise<Milestone> => {
    const { data } = await apiClient.post("/api/milestones/", payload);
    return data;
  },
  updateMilestone: async (
    id: number,
    payload: Partial<{
      title: string;
      start_date: string | null;
      target_date: string;
      objective: string;
      deliverable: string;
      responsible: number | null;
      status: string;
    }>,
  ): Promise<Milestone> => {
    const { data } = await apiClient.patch(`/api/milestones/${id}/`, payload);
    return data;
  },
  getMilestoneChanges: async (params: MilestoneChangeParams): Promise<MilestoneChangePage> => {
    const { data } = await apiClient.get("/api/milestone-changes/", { params });
    return data;
  },
  requestMilestoneChange: async (payload: {
    milestone: number;
    reason: string;
    changes: Partial<Record<MilestoneChangeField, string | null>>;
  }): Promise<MilestoneChange> => {
    const { data } = await apiClient.post("/api/milestone-changes/", payload, idempotent());
    return data;
  },
  decideMilestoneChange: async (id: number, action: "confirm" | "return", remarks = ""): Promise<MilestoneChange> => {
    const { data } = await apiClient.post(`/api/milestone-changes/${id}/${action}/`, { remarks });
    return data;
  },
  deleteMilestone: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/milestones/${id}/`);
  },
  /** Task 15/16: only a Draft, by its Project Leader or the System Admin (DELETE projects/<id>/). */
  deleteProject: async (id: number): Promise<void> => {
    await apiClient.delete(`/api/projects/${id}/`);
  },
  /** Task 19: View Other Information, the saved proposal as a PDF (GET projects/<id>/proposal-pdf/) in a blob URL. */
  proposalPdfUrl: async (id: number): Promise<string> => {
    const { data } = await apiClient.get(`/api/projects/${id}/proposal-pdf/`, { responseType: "blob" });
    const url = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return url;
  },
  updateProject: async (id: number, payload: Partial<Project> & { status_remarks?: string }): Promise<Project> => {
    const { data } = await apiClient.patch(`/api/projects/${id}/`, payload);
    return data;
  },
  getProjectHistory: async (id: number): Promise<ProjectHistoryEvent[]> => {
    const { data } = await apiClient.get(`/api/projects/${id}/history/`);
    return data;
  },
  getStatusHistory: async (id: number): Promise<ProjectStatusHistory[]> => {
    const { data } = await apiClient.get(`/api/projects/${id}/status-history/`);
    return data;
  },
  getActiveUsers: async (): Promise<AdminUser[]> => {
    const { data } = await apiClient.get("/api/users/by-role/");
    return data;
  },
  getUsersByRole: async (code: string): Promise<AdminUser[]> => {
    const { data } = await apiClient.get(`/api/users/by-role/?code=${code}`);
    return data;
  },
};