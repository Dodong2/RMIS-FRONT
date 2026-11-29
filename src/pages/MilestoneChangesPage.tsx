import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../components/layout/AppShell";
import { NoActualData } from "../components/common/NoActualData";
import { Pager, SectionCard, SkeletonRows, TableHead } from "../components/common/proto";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "../context/AuthContext";
import { MILESTONE_CHANGE_EVENTS, useRealtime } from "../hooks/useRealtime";
import { errorMessage } from "../lib/errorMessage";
import { notify } from "../lib/notify";
import { INPUT_CLS, INPUT_STYLE } from "../lib/protoStyles";
import { researchApi } from "../lib/researchApi";
import { MILESTONE_CHANGE_REVIEW_ROLE_CODES } from "../lib/roles";
import type { MilestoneChange, MilestoneChangeField, MilestoneChangeStatus } from "../types/research";

const PAGE_SIZE = 20;
const COLS = ["Submitted", "Project", "Milestone", "Change (before → proposed)", "Reason", "Edited by", "Status / RIUH", "Actions"];
const FIELD_LABEL: Record<MilestoneChangeField, string> = {
  title: "Activity", start_date: "Planned Start", target_date: "Planned End", objective: "Objective", deliverable: "Deliverable", remarks: "Remarks",
};
const STATUS: Record<MilestoneChangeStatus, { label: string; bg: string; color: string }> = {
  pending: { label: "Pending RIUH Confirmation", bg: "#fef3c7", color: "#b45309" },
  confirmed: { label: "Confirmed", bg: "#dcfce7", color: "#15803d" },
  returned: { label: "Returned", bg: "#fee2e2", color: "#b91c1c" },
};
const when = (iso: string) => new Date(iso).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });

export default function MilestoneChangesPage() {
  const [params] = useSearchParams();
  return (
    <AppShell title="Milestone Changes">
      <div className="space-y-5 animate-fade-in">
        <MilestoneChangesPanel initialStatus={params.get("status") ?? ""} />
      </div>
    </AppShell>
  );
}

export function MilestoneChangesPanel({ projectId, initialStatus = "", onDecided }: { projectId?: number; initialStatus?: string; onDecided?: () => void }) {
  const { user } = useAuth();
  const canReview = MILESTONE_CHANGE_REVIEW_ROLE_CODES.includes(user?.role?.code ?? "");
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [returning, setReturning] = useState<MilestoneChange | null>(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const query = { project: projectId, status: (status || undefined) as MilestoneChangeStatus | undefined, q: q || undefined, page, page_size: PAGE_SIZE };
  const list = useQuery({ queryKey: ["milestone-changes", query], queryFn: () => researchApi.getMilestoneChanges(query), placeholderData: keepPreviousData });
  useRealtime(MILESTONE_CHANGE_EVENTS, () => queryClient.invalidateQueries({ queryKey: ["milestone-changes"] }));

  const decide = async (change: MilestoneChange, action: "confirm" | "return", text = "") => {
    setBusy(change.id);
    try {
      await researchApi.decideMilestoneChange(change.id, action, text);
      notify.success(action === "confirm" ? "Change confirmed and applied to the Work Plan. CRC/CRD was notified." : "Change returned to the Project Leader.");
      setReturning(null);
      queryClient.invalidateQueries({ queryKey: ["milestone-changes"] });
      onDecided?.();
    } catch (err) {
      notify.error(errorMessage(err, "Could not save your decision."));
    } finally {
      setBusy(null);
    }
  };

  const total = list.data?.count ?? 0;
  const rows = list.data?.results ?? [];

  return (
    <>
      <SectionCard title="Milestone Changes">
        <p className="px-4 pt-3 text-xs" style={{ color: "#64748b" }}>
          Work Plan changes proposed by Project Leaders after registration. A change is applied only when RIUH confirms it; CRC/CRD is then notified.
        </p>
        <div className="grid gap-3 p-4 md:grid-cols-3">
          <input aria-label="Search" placeholder="Search NTP, title, milestone or leader" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className={INPUT_CLS} style={INPUT_STYLE} />
          <select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className={INPUT_CLS} style={INPUT_STYLE}>
            <option value="">All Status</option>
            {(Object.keys(STATUS) as MilestoneChangeStatus[]).map((k) => <option key={k} value={k}>{STATUS[k].label}</option>)}
          </select>
        </div>

        {list.isPending ? (
          <SkeletonRows rows={5} />
        ) : list.isError ? (
          <NoActualData message="Could not load the milestone changes." hint="Check your connection and refresh." />
        ) : rows.length === 0 ? (
          <NoActualData message="No milestone changes match these filters." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <TableHead cols={COLS} />
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-t align-top" style={{ borderColor: "#f1f5f9" }}>
                      <td className="px-4 py-3 whitespace-nowrap">{when(c.submitted_at)}</td>
                      <td className="px-4 py-3 min-w-[180px]">
                        <p className="font-bold" style={{ color: "#0d2a5e" }}>{c.project_code}</p>
                        <p style={{ color: "#64748b" }}>{c.project_title}</p>
                        <p style={{ color: "#94a3b8" }}>{[c.campus, c.college].filter(Boolean).join(" · ")}</p>
                      </td>
                      <td className="px-4 py-3 min-w-[140px] font-semibold">{c.milestone_title}</td>
                      <td className="px-4 py-3 min-w-[220px]">
                        {(Object.keys(c.proposed) as MilestoneChangeField[]).map((f) => (
                          <p key={f} className="mb-1">
                            <span className="font-semibold">{FIELD_LABEL[f]}:</span>{" "}
                            <span style={{ color: "#94a3b8", textDecoration: "line-through" }}>{c.previous[f] || "—"}</span> → <span style={{ color: "#0d2a5e" }}>{c.proposed[f] || "—"}</span>
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3 min-w-[160px]">{c.reason}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{c.submitted_by_name}</p>
                        {c.submitted_by_name !== c.project_leader && <p style={{ color: "#64748b" }}>Leader: {c.project_leader}</p>}
                      </td>
                      <td className="px-4 py-3 min-w-[160px]">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap" style={{ background: STATUS[c.status].bg, color: STATUS[c.status].color }}>
                          {STATUS[c.status].label}
                        </span>
                        {c.reviewed_by_name && (
                          <p className="mt-1" style={{ color: "#64748b" }}>
                            {c.status === "confirmed" ? "Confirmed" : "Returned"} by {c.reviewed_by_name}
                            {c.reviewed_at && ` · ${when(c.reviewed_at)}`}
                          </p>
                        )}
                        {c.review_remarks && <p className="mt-1" style={{ color: "#64748b" }}>Remarks: {c.review_remarks}</p>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {canReview && c.status === "pending" ? (
                          <div className="flex gap-1.5">
                            <button disabled={busy === c.id} onClick={() => decide(c, "confirm")} className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white disabled:opacity-50" style={{ background: "#059669" }}>
                              Confirm
                            </button>
                            <button disabled={busy === c.id} onClick={() => { setRemarks(""); setReturning(c); }} className="px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-50" style={{ background: "#fee2e2", color: "#b91c1c" }}>
                              Return
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: "#94a3b8" }}>—</span>
                        )}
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

      <Dialog open={returning !== null} onOpenChange={(o) => !o && setReturning(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle style={{ color: "#0d2a5e" }}>Return Change</DialogTitle>
          </DialogHeader>
          <label className="label-field">Remarks for the Project Leader <span style={{ color: "#dc2626" }}>*</span></label>
          <textarea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={INPUT_CLS} style={INPUT_STYLE} />
          <DialogFooter>
            <button onClick={() => setReturning(null)} className="px-4 py-2 rounded-lg text-sm font-medium" style={{ background: "#f1f5f9", color: "#64748b" }}>Cancel</button>
            <button
              disabled={!remarks.trim() || busy !== null}
              onClick={() => returning && decide(returning, "return", remarks.trim())}
              className="px-5 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              style={{ background: "#b91c1c" }}
            >
              Return Change
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
