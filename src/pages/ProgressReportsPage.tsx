import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AppShell } from "../components/layout/AppShell";
import { NoActualData } from "../components/common/NoActualData";
import { Pager, SectionCard, SkeletonRows, TableHead } from "../components/common/proto";
import { monitoringApi } from "../lib/monitoringApi";
import { notify } from "../lib/notify";
import { INPUT_CLS, INPUT_STYLE } from "../lib/protoStyles";
import { downloadReport, reportErrorMessage, reportsApi } from "../lib/reportsApi";
import type { ProjectProgressRow } from "../types/monitoring";

const PAGE_SIZE = 20;
const COLS = ["Project", "College", "Project Leader", "Monthly", "Midterm (Appendix E)", "Terminal (Appendix F)", "R&D Quarterly", "Generate Form"];
const QUARTERLY_LABEL: Record<string, string> = {
  draft: "Draft", submitted: "Submitted", under_review: "Under Review", returned_for_revision: "For Revision", endorsed: "Endorsed", approved: "Approved",
};
type Fmt = "pdf" | "docx";
type Form = "e" | "f" | "q";

const monthLabel = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-PH", { month: "short", year: "numeric" });

function Pill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap" style={ok ? { background: "#dcfce7", color: "#15803d" } : { background: "#f1f5f9", color: "#64748b" }}>
      {text}
    </span>
  );
}

export default function ProgressReportsPage() {
  const [q, setQ] = useState("");
  const [college, setCollege] = useState("");
  const [page, setPage] = useState(1);
  const [fmt, setFmt] = useState<Fmt>("pdf");
  const [busy, setBusy] = useState("");
  const params = { q: q || undefined, college: college || undefined, page, page_size: PAGE_SIZE };
  const list = useQuery({ queryKey: ["progress-reports", params], queryFn: () => monitoringApi.getProgressReports(params), placeholderData: keepPreviousData });

  const generate = async (row: ProjectProgressRow, form: Form) => {
    setBusy(`${row.id}-${form}`);
    try {
      if (form === "e") await reportsApi.downloadAppendixE(row.id, fmt);
      else if (form === "f") await reportsApi.downloadAppendixF(row.id, fmt);
      else {
        const ids = (await monitoringApi.getQuarterlyReports()).filter((r) => r.project === row.id && r.status === "approved").map((r) => r.id);
        if (ids.length === 0) throw new Error("No approved quarterly report yet.");
        await downloadReport("/api/monitoring/quarterly-reports/export/", { file_format: fmt, ids: ids.join(",") }, `quarterly_progress_reports.${fmt}`);
      }
    } catch (err) {
      notify.error(err instanceof Error && form === "q" && err.message.startsWith("No approved") ? err.message : await reportErrorMessage(err, "Could not generate the form."));
    } finally {
      setBusy("");
    }
  };

  const total = list.data?.count ?? 0;
  const rows = list.data?.results ?? [];
  const btn = (row: ProjectProgressRow, form: Form, label: string, enabled: boolean, why: string) => (
    <button
      key={form}
      disabled={!enabled || !!busy}
      title={enabled ? `Generate ${label} (${fmt === "pdf" ? "PDF" : "Word"})` : why}
      onClick={() => generate(row, form)}
      className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white disabled:opacity-40 whitespace-nowrap"
      style={{ background: "#0d2a5e" }}
    >
      {busy === `${row.id}-${form}` ? "Generating…" : label}
    </button>
  );

  return (
    <AppShell title="Project Progress Reports">
      <div className="space-y-5 animate-fade-in">
        <SectionCard
          title="Project Progress Reports"
          aside={
            <label className="text-xs font-semibold flex items-center gap-2" style={{ color: "#64748b" }}>
              Form format
              <select aria-label="Form format" value={fmt} onChange={(e) => setFmt(e.target.value as Fmt)} className={INPUT_CLS} style={INPUT_STYLE}>
                <option value="pdf">PDF</option>
                <option value="docx">Word</option>
              </select>
            </label>
          }
        >
          <p className="px-4 pt-3 text-xs" style={{ color: "#64748b" }}>
            Report status of each project in your scope. Generate Form builds the official form from the submitted report: Appendix E needs a Midterm report, Appendix F a Terminal report, Quarterly an approved R&D Quarterly report.
          </p>
          <div className="grid gap-3 p-4 md:grid-cols-3">
            <input aria-label="Search" placeholder="Search NTP, title or Project Leader" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={INPUT_CLS} style={INPUT_STYLE} />
            <input aria-label="College" placeholder="College (e.g. CAS)" value={college} onChange={(e) => { setCollege(e.target.value.trim()); setPage(1); }} className={INPUT_CLS} style={INPUT_STYLE} />
          </div>

          {list.isPending ? (
            <SkeletonRows rows={5} />
          ) : list.isError ? (
            <NoActualData message="Could not load the progress reports." hint="Check your connection and refresh." />
          ) : rows.length === 0 ? (
            <NoActualData message="No projects match these filters." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <TableHead cols={COLS} />
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-t align-top" style={{ borderColor: "#f1f5f9" }}>
                        <td className="px-4 py-3 min-w-[200px]">
                          <p className="font-bold" style={{ color: "#0d2a5e" }}>{r.project_code || `#${r.id}`}</p>
                          <p style={{ color: "#64748b" }}>{r.title}</p>
                        </td>
                        <td className="px-4 py-3">{r.college || "—"}</td>
                        <td className="px-4 py-3">{r.project_leader || "—"}</td>
                        <td className="px-4 py-3">
                          <Pill ok={r.monthly.count > 0} text={r.monthly.count ? `${r.monthly.count} · last ${monthLabel(r.monthly.latest_period!)}` : "None yet"} />
                        </td>
                        <td className="px-4 py-3">
                          <Pill ok={r.midterm.count > 0} text={r.midterm.count ? `Year ${r.midterm.years.join(", ")}` : "None yet"} />
                        </td>
                        <td className="px-4 py-3">
                          <Pill ok={r.terminal.submitted} text={r.terminal.certified ? "Certified" : r.terminal.submitted ? "Submitted" : "None yet"} />
                        </td>
                        <td className="px-4 py-3">
                          {r.quarterly.latest ? (
                            <Pill ok={r.quarterly.approved > 0} text={`${r.quarterly.latest.year} Q${r.quarterly.latest.quarter} ${QUARTERLY_LABEL[r.quarterly.latest.status] ?? r.quarterly.latest.status} · ${r.quarterly.approved}/${r.quarterly.count} approved`} />
                          ) : (
                            <Pill ok={false} text="None yet" />
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {btn(r, "e", "Appendix E", r.midterm.count > 0, "No Midterm report yet")}
                            {btn(r, "f", "Appendix F", r.terminal.submitted, "No Terminal report yet")}
                            {btn(r, "q", "Quarterly", r.quarterly.approved > 0, "No approved Quarterly report yet")}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={page} pageCount={Math.ceil(total / PAGE_SIZE)} total={total} size={PAGE_SIZE} onPage={setPage} />
            </>
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}
