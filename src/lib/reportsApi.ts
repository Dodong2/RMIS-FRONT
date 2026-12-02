import { apiClient } from "./apiClient";
import type { AccomplishmentSummary, GeneratedReportLog, ReportFormat } from "../types/reports";
import type { ExportDoc } from "./exportFiles";

function extractFilename(disposition: unknown, fallback: string): string {
  if (typeof disposition !== "string") return fallback;
  const match = disposition.match(/filename="?([^"]+)"?/);
  return match ? match[1] : fallback;
}

export async function downloadReport(
  url: string,
  params: Record<string, string | number | undefined>,
  fallbackName: string,
) {
  saveDownload(await apiClient.get(url, { params, responseType: "blob" }), fallbackName);
}

function saveDownload(response: { data: unknown; headers: Record<string, unknown> }, fallbackName: string) {
  const filename = extractFilename(response.headers["content-disposition"], fallbackName);
  const blobUrl = window.URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

/** Report errors come back as a JSON body, but axios still delivers it as a Blob
 * because the request used responseType: "blob" — this reads it back out. */
export async function reportErrorMessage(err: unknown, fallback: string): Promise<string> {
  const data = (err as { response?: { data?: unknown } })?.response?.data;
  if (!(data instanceof Blob)) return fallback;
  try {
    const parsed = JSON.parse(await data.text());
    return typeof parsed.detail === "string" ? parsed.detail : fallback;
  } catch {
    return fallback;
  }
}

export type AnalyticsExportFormat = "pdf" | "docx" | "xlsx";

/** Client Task 95: the PDF uses a standard font without the peso sign, so it is spelled out there (Word keeps ₱). */
export function analyticsPayload(doc: ExportDoc, format: AnalyticsExportFormat): ExportDoc {
  if (format !== "pdf") return doc;
  const safe = (v: string | number) => String(v).replace(/₱/g, "PHP ");
  return {
    title: safe(doc.title),
    scope: safe(doc.scope),
    sections: doc.sections.map((s) => ({ heading: safe(s.heading), head: s.head.map(safe), body: s.body.map((row) => row.map(safe)) })),
  };
}

export const reportsApi = {
  /** Client Task 95: one Analytics tab as a PDF or Word file (analytics.export, RIUH and up). */
  exportAnalytics: async (doc: ExportDoc, format: AnalyticsExportFormat) =>
    saveDownload(
      await apiClient.post("/api/reports/analytics-export/", analyticsPayload(doc, format), { params: { file_format: format }, responseType: "blob" }),
      `analytics.${format}`,
    ),
  downloadAppendixE: (projectId: number, fileFormat: ReportFormat) =>
    downloadReport(`/api/reports/appendix-e/${projectId}/`, { file_format: fileFormat }, `appendix_e.${fileFormat}`),
  downloadAppendixF: (projectId: number, fileFormat: ReportFormat) =>
    downloadReport(`/api/reports/appendix-f/${projectId}/`, { file_format: fileFormat }, `appendix_f.${fileFormat}`),
  downloadAppendixG: (params: { campus?: string; year?: string; file_format: ReportFormat }) =>
    downloadReport("/api/reports/appendix-g/", params, `appendix_g.${params.file_format}`),
  downloadProjectList: (params: {
    campus?: string;
    funding_type?: string;
    status?: string;
    rde_thrust?: string;
    year?: string;
    file_format: ReportFormat;
  }) => downloadReport("/api/reports/projects/", params, `project_list.${params.file_format}`),
  /** LSPU-RDO-SF-018 Research Proposal Form, laid out like the registration preview. */
  downloadProposalForm: (projectId: number, fileFormat: ReportFormat) =>
    downloadReport(`/api/reports/proposal-form/${projectId}/`, { file_format: fileFormat }, `research_proposal_form.${fileFormat}`),
  /** Project staff Monthly Accomplishment Report, pulled from their task updates; month = "YYYY-MM", user defaults to self. */
  downloadAccomplishment: (params: { month: string; user?: number; file_format: ReportFormat }) =>
    downloadReport("/api/reports/accomplishment/", params, `accomplishment_${params.month}.${params.file_format}`),
  /** The Accomplishment Report page's numbers and rows, identical to the download. */
  getAccomplishmentSummary: async (params: { month: string; user?: number }): Promise<AccomplishmentSummary> => {
    const { data } = await apiClient.get("/api/reports/accomplishment/summary/", { params });
    return data;
  },
  downloadModule: (
    type: "financial" | "compliance" | "personnel" | "outputs",
    params: { campus?: string; funding_type?: string; file_format: ReportFormat },
  ) => downloadReport(`/api/reports/${type}/`, params, `${type}.${params.file_format}`),
  getLogs: async (): Promise<GeneratedReportLog[]> => {
    const { data } = await apiClient.get("/api/reports/logs/");
    return data;
  },
};
