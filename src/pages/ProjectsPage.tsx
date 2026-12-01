import { Plus, Search, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { assignmentsQuery, milestonesQuery, monitoringStatusQuery, useBudgets, useProjects } from "../lib/queries";
import { REVIEW_PAGE_SIZE, currentLib, leaderSubmitLabel, newestFirst } from "../lib/projectReview";
import { pageOf } from "../lib/paging";
import { Pager } from "../components/common/proto";
import { useReviewStep } from "../lib/useReviewStep";
import { ProjectReviewWorkflow, ReviewStatusBadge } from "../components/projects/ProjectReviewWorkflow";
import { SubmitConfirmDialog } from "../components/projects/SubmitConfirmDialog";
import { RESEARCH_TYPE_LABELS, SDG_COLORS, SDG_LABELS } from "../lib/projectOptions";
import { PROJECT_STATUS_LABELS, PROJECT_STATUS_STYLE, SUMMARY_GROUPS, SUMMARY_LABELS, SUMMARY_STYLE, showsLifecycle, summaryGroup, type SummaryGroup } from "../lib/projectStatus";
import type { FundingType, Project, RecordStatus } from "../types/research";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { NoActualData } from "../components/common/NoActualData";
import { useAuth } from "../context/AuthContext";
import { AppShell } from "../components/layout/AppShell";
import { notify } from "../lib/notify";
import { REGISTRATION_ROLE_CODES, personName } from "../lib/roles";
import { useFundingTypes } from "../lib/fundingTypes";



const peso = (n: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);

function StatusBadge({ status }: { status: RecordStatus }) {
  const c = PROJECT_STATUS_STYLE[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full" style={{ background: c.bg, color: c.text }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c.dot }} />
      {PROJECT_STATUS_LABELS[status]}
    </span>
  );
}

function ProgressBar({ label, pct, color }: { label: string; pct: number | null | undefined; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span style={{ color: "#94a3b8" }}>{label}</span>
        <span className="font-mono font-bold" style={{ color }}>
          {pct === undefined ? "…" : pct === null ? "—" : `${Math.round(pct)}%`}
        </span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct ?? 0)}%`, background: color }} />
      </div>
    </div>
  );
}

function ProjectsContent() {
  const fundingTypes = useFundingTypes();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canRegister = !!user?.role && REGISTRATION_ROLE_CODES.includes(user.role.code);

  const projectsResult = useProjects();
  const projects = projectsResult.data ?? [];
  const isLoading = projectsResult.isPending;
  const milestones = useQuery(milestonesQuery).data ?? [];
  // Client 2026-10-24: each project's review (Draft -> CRC Chair -> Budget Officer) runs on its LIB
  const budgets = useBudgets().data ?? [];
  const reviewStep = useReviewStep();
  // Task 16 (2026-10-30): the card's Submit Project Proposal asks in a modal (SubmitConfirmDialog), not a toast
  const [submitting, setSubmitting] = useState<{ id: number; status: Project["review_status"] } | null>(null);
  const submitFromCard = (projectId: number, status: Project["review_status"]) => {
    if (!currentLib(budgets, projectId)) return notify.error("Prepare the LIB under Budget Management first, then submit the project.");
    setSubmitting({ id: projectId, status });
  };
  const confirmSubmit = () => {
    const lib = submitting && currentLib(budgets, submitting.id);
    if (!submitting || !lib) return;
    const resubmit = submitting.status !== "draft";
    reviewStep.mutate(
      { budget: lib.id, step: resubmit ? "resubmit" : "submit", done: resubmit ? "Revisions resubmitted to the CRC/CRD." : "Project proposal submitted to the CRC/CRD." },
      { onSuccess: () => setSubmitting(null) },
    );
  };
  const assignments = useQuery(assignmentsQuery({ active: true })).data ?? [];
  const [filterStatus, setFilterStatus] = useState<SummaryGroup | "all">("all");
  const [filterType, setFilterType] = useState<FundingType | "all">("all");
  const [filterSdg, setFilterSdg] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (projectsResult.isError) notify.error("Could not load projects. Check your connection and refresh.");
  }, [projectsResult.isError]);

  const counts = projects.reduce<Record<string, number>>((acc, p) => {
    const g = summaryGroup(p);
    if (g) acc[g] = (acc[g] ?? 0) + 1;
    return acc;
  }, {});

  const q = search.toLowerCase();
  const visible = newestFirst(projects).filter((p) => {
    const matchStatus = filterStatus === "all" || summaryGroup(p) === filterStatus;
    const matchType = filterType === "all" || p.funding_type === filterType;
    const matchSdg = filterSdg === "all" || p.sdgs.includes(Number(filterSdg));
    const matchSearch =
      p.title.toLowerCase().includes(q) ||
      p.project_code.toLowerCase().includes(q) ||
      p.implementing_unit.toLowerCase().includes(q) ||
      p.cooperating_agencies.toLowerCase().includes(q);
    return matchStatus && matchType && matchSdg && matchSearch;
  });
  // Task 16 (2026-10-30): the cards are paged too, five a page, back to page 1 when a filter changes
  const cardKey = [filterStatus, filterType, filterSdg, search].join("|");
  const [cardPage, setCardPage] = useState({ key: cardKey, n: 1 });
  const cards = pageOf(visible, cardPage.key === cardKey ? cardPage.n : 1, REVIEW_PAGE_SIZE);
  // Task 2A (2026-12-01): status (30 queries, ~2 s each on the server) only for the cards on screen, not every project
  const statusResults = useQueries({ queries: cards.rows.map((p) => monitoringStatusQuery(p.id)) });
  const statuses = Object.fromEntries(
    cards.rows.map((p, i) => [p.id, statusResults[i]?.isError ? null : statusResults[i]?.data]),
  );

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-black text-xl" style={{ color: "#0d2a5e" }}>Research Projects</h2>
          <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>
            {projects.length} registered project{projects.length !== 1 ? "s" : ""}
          </p>
        </div>
        {canRegister && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate("/projects/new")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, #0d2a5e, #1a3f7a)" }}
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              Register Approved Project
            </button>
          </div>
        )}
      </div>

      {projects.length > 0 && <ProjectReviewWorkflow projects={projects} budgets={budgets} userId={user?.pk} roleCode={user?.role?.code ?? ""} />}
      <SubmitConfirmDialog
        open={submitting !== null}
        action={(submitting && leaderSubmitLabel(submitting.status)) ?? "Submit Project Proposal"}
        pending={reviewStep.isPending}
        onCancel={() => setSubmitting(null)}
        onConfirm={confirmSubmit}
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {(["all", ...SUMMARY_GROUPS] as const).map((s) => {
          const isAll = s === "all";
          const count = isAll ? projects.length : counts[s] ?? 0;
          const active = filterStatus === s;
          const c = isAll ? { bg: "#f1f5f9", text: "#475569", dot: "#94a3b8" } : SUMMARY_STYLE[s];
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="rounded-xl p-3 text-left transition-all hover:shadow-sm"
              style={{
                background: active ? (isAll ? "#0d2a5e" : c.bg) : "white",
                border: `2px solid ${active ? (isAll ? "#0d2a5e" : c.dot) : "#e2e8f0"}`,
              }}
            >
              <p className="text-lg font-black" style={{ color: active ? (isAll ? "white" : c.text) : "#0d2a5e" }}>{count}</p>
              <p className="text-xs font-semibold mt-0.5 leading-tight" style={{ color: active ? (isAll ? "rgba(255,255,255,0.7)" : c.text) : "#94a3b8" }}>
                {isAll ? "All" : SUMMARY_LABELS[s]}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <Search size={14} color="#94a3b8" className="absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            placeholder="Search projects, codes, units, agencies..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-4 py-2 rounded-xl text-sm border outline-none w-full sm:w-[280px]"
            style={{ background: "white", borderColor: "#e2e8f0", color: "#334155" }}
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as FundingType | "all")}
          className="px-3 py-2 rounded-xl text-sm border outline-none"
          style={{ background: "white", borderColor: "#e2e8f0", color: "#334155" }}
        >
          <option value="all">All Funding Types</option>
          {fundingTypes.options.map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          value={filterSdg}
          onChange={(e) => setFilterSdg(e.target.value)}
          className="px-3 py-2 rounded-xl text-sm border outline-none max-w-[200px]"
          style={{ background: "white", borderColor: "#e2e8f0", color: "#334155" }}
        >
          <option value="all">All SDGs</option>
          {Object.entries(SDG_LABELS).map(([k, title]) => (
            <option key={k} value={k}>SDG {k}: {title}</option>
          ))}
        </select>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          [0, 1, 2].map((i) => <div key={i} className="h-40 rounded-2xl animate-pulse" style={{ background: "white", border: "1px solid #e2e8f0" }} />)
        ) : projects.length === 0 ? (
          <NoActualData hint={canRegister ? 'Click "Register Approved Project" once a project has its Notice to Proceed.' : undefined} />
        ) : visible.length === 0 ? (
          <div className="text-center py-16 rounded-2xl" style={{ background: "white", border: "1px solid #e2e8f0" }}>
            <SearchX className="mx-auto mb-2 h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="text-sm font-semibold" style={{ color: "#64748b" }}>No projects match your filters.</p>
          </div>
        ) : (
          cards.rows.map((proj) => {
            const ms = milestones.filter((m) => m.project === proj.id);
            const msDone = ms.filter((m) => m.status === "done").length;
            const team = assignments.filter((a) => a.project === proj.id).length + 1;
            const st = statuses[proj.id];
            return (
              <div
                key={proj.id}
                onClick={() => navigate(`/projects/${proj.id}`)}
                className="rounded-2xl p-5 cursor-pointer transition-all hover:shadow-lg hover:border-[#0891b2] hover:-translate-y-px"
                style={{ background: "white", border: "1px solid #e2e8f0" }}
              >
                <div className="flex flex-wrap items-start gap-3 justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded" style={{ background: "#e0f2fe", color: "#0369a1" }}>
                        {proj.project_code}
                      </span>
                      {showsLifecycle(proj) && <StatusBadge status={proj.status} />}
                      <ReviewStatusBadge status={proj.review_status} />
                      {proj.research_type && (
                        <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ background: "#f1f5f9", color: "#64748b" }}>
                          {RESEARCH_TYPE_LABELS[proj.research_type]}
                        </span>
                      )}
                      <span className="text-xs px-2 py-0.5 rounded font-medium" style={{ background: "#f1f5f9", color: "#64748b" }}>
                        {fundingTypes.label(proj.funding_type)}
                      </span>
                      {proj.campus && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "#e0f2fe", color: "#0891b2" }}>
                          {proj.campus}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-sm leading-snug" style={{ color: "#0d2a5e" }}>{proj.title}</h3>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5 text-xs" style={{ color: "#64748b" }}>
                      <span>
                        PI: <strong>{personName(proj.lead_detail)}</strong>
                      </span>
                      {proj.implementing_unit && (
                        <>
                          <span>·</span>
                          <span>{proj.implementing_unit}</span>
                        </>
                      )}
                      {proj.cooperating_agencies && (
                        <>
                          <span>·</span>
                          <span className="font-semibold" style={{ color: "#0891b2" }}>{proj.cooperating_agencies}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs" style={{ color: "#94a3b8" }}>Total Project Cost</p>
                    <p className="text-lg font-black font-mono" style={{ color: "#0d2a5e" }}>
                      {proj.total_cost ? peso(Number(proj.total_cost)) : "—"}
                    </p>
                    {proj.lead === user?.pk && leaderSubmitLabel(proj.review_status) && (
                      <button
                        disabled={reviewStep.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          submitFromCard(proj.id, proj.review_status);
                        }}
                        className="mt-2 rounded-xl px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1a3f7a] disabled:opacity-50"
                        style={{ background: "#0d2a5e" }}
                      >
                        {leaderSubmitLabel(proj.review_status)}
                      </button>
                    )}
                  </div>
                </div>
                {proj.sdgs.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {[...proj.sdgs].sort((a, b) => a - b).map((n) => (
                      <div
                        key={n}
                        title={`SDG ${n}: ${SDG_LABELS[n] ?? ""}`}
                        className="w-5 h-5 flex items-center justify-center rounded text-[10px] font-black text-white cursor-help"
                        style={{ background: SDG_COLORS[n] ?? "#64748b" }}
                      >
                        {n}
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <p style={{ color: "#94a3b8" }}>Period</p>
                    <p className="font-semibold" style={{ color: "#334155" }}>
                      {proj.start_date ?? "—"} – {proj.target_end_date ?? "—"}
                    </p>
                  </div>
                  <div>
                    <p style={{ color: "#94a3b8" }}>Milestones</p>
                    <p className="font-semibold" style={{ color: "#334155" }}>{msDone}/{ms.length} done</p>
                  </div>
                  <div>
                    <p style={{ color: "#94a3b8" }}>Campus</p>
                    <p className="font-semibold truncate" style={{ color: "#334155", maxWidth: "160px" }}>{proj.campus || "—"}</p>
                  </div>
                  <div>
                    <p style={{ color: "#94a3b8" }}>Team</p>
                    <p className="font-semibold" style={{ color: "#334155" }}>
                      {team} member{team !== 1 ? "s" : ""}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ProgressBar label="Physical Progress (deliverables)" pct={st === undefined ? undefined : st?.deliverables_pct ?? null} color="#0891b2" />
                  <ProgressBar label="Financial Utilization" pct={st === undefined ? undefined : st?.budget_used_pct ?? null} color="#7c3aed" />
                </div>
              </div>
            );
          })
        )}
        <Pager page={cards.page} pageCount={cards.pageCount} total={visible.length} size={REVIEW_PAGE_SIZE} onPage={(n) => setCardPage({ key: cardKey, n })} />
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <ProtectedRoute>
      <AppShell title="Project Management">
        <ProjectsContent />
      </AppShell>
    </ProtectedRoute>
  );
}
