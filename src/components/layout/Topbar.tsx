import { Bell, Menu } from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { BELL_STALE_MS, procurementRequestsQuery, realignmentsQuery, riskAlertsQuery, useBudgets, useProjects } from "../../lib/queries";
import { MILESTONE_CHANGE_EVENTS, PROCUREMENT_EVENTS, useRealtime } from "../../hooks/useRealtime";
import { researchApi } from "../../lib/researchApi";
import { MILESTONE_CHANGE_REVIEW_ROLE_CODES, initialsFrom, personName, resolveTier, roleLabel, roleScopeLine } from "../../lib/roles";
import { protoRoleStyle } from "../../lib/protoRole";
import { libToDo } from "../../lib/libWorkflow";
import { alertKey, loadSeen, saveSeen, unseenKeys } from "../../lib/bellSeen";
import type { User } from "../../types/auth";

const BUDGET_REVIEWER_ROLE_CODES = ["system_admin", "finance_budget"];
const LIB_ENDORSER_ROLE_CODES = ["system_admin", "crc_chair"];
const PROCUREMENT_LEADER_ROLE_CODES = ["project_leader"];
const PROCUREMENT_OFFICE_ROLE_CODES = ["system_admin", "procurement_officer_lib"];

interface TopbarProps {
  user: User | null;
  isLoading?: boolean;
  title: string;
  onOpenSidebar: () => void;
}

function scopeSubtitle(user: User | null): string {
  const tier = resolveTier(user?.role);
  if (tier === "system_admin" || tier === "institution_oversight") return "All Campuses · LSPU–RMIS";
  const scope = user?.office || roleScopeLine(user?.role);
  return scope ? `${scope} · LSPU–RMIS` : "LSPU–RMIS";
}

export function Topbar({ user, isLoading, title, onOpenSidebar }: TopbarProps) {
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const roleStyle = protoRoleStyle(user?.role);
  const userId = user?.pk;
  const alertsQ = useQuery({ ...riskAlertsQuery(userId ?? 0), enabled: !!userId });
  const inbox = alertsQ.data ?? null;
  const alerts = inbox?.alerts ?? [];

  // Budget Officer (+ system_admin for testing): LIBs to certify and realignments to approve.
  const isBudgetReviewer = BUDGET_REVIEWER_ROLE_CODES.includes(user?.role?.code ?? "");
  const isLibEndorser = LIB_ENDORSER_ROLE_CODES.includes(user?.role?.code ?? "");
  const isLeader = user?.role?.code === "project_leader";
  const watchesLibs = isBudgetReviewer || isLibEndorser || isLeader;
  const budgetsQ = useBudgets(undefined, { enabled: watchesLibs, staleTime: BELL_STALE_MS });
  const projectsQ = useProjects({ enabled: watchesLibs, staleTime: BELL_STALE_MS });
  const realignmentsQ = useQuery({ ...realignmentsQuery(), enabled: isBudgetReviewer, staleTime: BELL_STALE_MS });
  const isProcurementLeader = PROCUREMENT_LEADER_ROLE_CODES.includes(user?.role?.code ?? "");
  const isProcurementOffice = PROCUREMENT_OFFICE_ROLE_CODES.includes(user?.role?.code ?? "");
  const procurementQ = useQuery({ ...procurementRequestsQuery(), enabled: isProcurementLeader || isProcurementOffice, staleTime: BELL_STALE_MS });
  const queryClient = useQueryClient();
  useRealtime(PROCUREMENT_EVENTS, () => queryClient.invalidateQueries({ queryKey: procurementRequestsQuery().queryKey }));
  // Client Task 90 (2026-11-27): RIUH/System Admin see pending changes, CRC/CRD the ones RIUH confirmed and the Project
  // Leader the returned ones, both for the last 7 days (no read state).
  const roleCode = user?.role?.code ?? "";
  const [mountedAt] = useState(() => Date.now());
  const changeStatus = MILESTONE_CHANGE_REVIEW_ROLE_CODES.includes(roleCode) ? "pending" : roleCode === "crc_chair" ? "confirmed" : isLeader ? "returned" : null;
  const changesQ = useQuery({
    queryKey: ["milestone-changes", { status: changeStatus, page_size: 50 }],
    queryFn: () => researchApi.getMilestoneChanges({ status: changeStatus ?? undefined, page_size: 50 }),
    enabled: changeStatus !== null,
    staleTime: BELL_STALE_MS,
  });
  useRealtime(MILESTONE_CHANGE_EVENTS, () => queryClient.invalidateQueries({ queryKey: ["milestone-changes"] }));
  const budgetItems: { key: string; text: string; sub: string; link: string; area: string }[] = [];
  for (const b of watchesLibs ? (budgetsQ.data ?? []) : []) {
    if (!b.is_current || b.line_items.length === 0) continue;
    const p = projectsQ.data?.find((x) => x.id === b.project);
    const label = `${p?.project_code ?? `Project #${b.project}`} LIB v${b.version_number}${p ? ` · ${p.title}` : ""}`;
    // Client 2026-10-21 LIB workflow: the same to-do as the Budget page's project list; a Draft isn't a bell item.
    const sub = b.status === "draft" ? null : libToDo(b, { isOwnLeader: isLeader && p?.lead === userId, canEndorse: isLibEndorser, canCertify: isBudgetReviewer });
    if (sub) budgetItems.push({ key: `lib${b.id}:${b.status}`, text: label, sub, link: `/budget?project=${b.project}`, area: "Budget" });
  }
  if (isBudgetReviewer) {
    const pending = (realignmentsQ.data ?? []).filter((r) => r.status === "pending_approval" || r.status === "pending_bor").length;
    if (pending > 0) {
      budgetItems.push({
        key: `realign:${pending}`,
        text: `${pending} realignment request${pending !== 1 ? "s" : ""} submitted`,
        sub: "Waiting for approval",
        link: "/budget?view=realignments",
        area: "Budget",
      });
    }
  }
  const procurement = procurementQ.data ?? [];
  if (isProcurementLeader) {
    for (const r of procurement) {
      const no = `PR-${String(r.id).padStart(4, "0")}`;
      if (r.status === "under_review" && r.received_by_name) {
        budgetItems.push({
          key: `pr${r.id}:${r.status}`,
          text: `Your procurement request ${no} was received by ${r.received_by_name}${r.received_by_role ? ` (${r.received_by_role})` : ""}`,
          sub: "Under Review",
          link: `/procurement?request=${r.id}`,
          area: "Procurement",
        });
      } else if (r.status === "returned_for_revision") {
        budgetItems.push({
          key: `pr${r.id}:${r.status}`,
          text: `Your procurement request ${no} was returned for revision${r.remarks ? `: ${r.remarks}` : ""}`,
          sub: "Revise and resubmit",
          link: `/procurement?request=${r.id}`,
          area: "Procurement",
        });
      }
    }
  }
  if (isProcurementOffice) {
    const submitted = procurement.filter((r) => r.status === "requested").length;
    if (submitted > 0) {
      budgetItems.push({
        key: `pr-submitted:${submitted}`,
        text: `${submitted} new procurement request${submitted !== 1 ? "s" : ""} submitted`,
        sub: "Waiting to be received",
        link: "/procurement?view=pending",
        area: "Procurement",
      });
    }
  }
  if (changeStatus === "pending" && (changesQ.data?.count ?? 0) > 0) {
    const n = changesQ.data!.count;
    budgetItems.push({ key: `ms-pending:${n}`, text: `${n} milestone change${n !== 1 ? "s" : ""} submitted`, sub: "Waiting for RIUH confirmation", link: "/milestone-changes?status=pending", area: "Work Plan" });
  } else if (changeStatus === "confirmed" || changeStatus === "returned") {
    const weekAgo = mountedAt - 7 * 24 * 3600 * 1000;
    for (const c of changesQ.data?.results ?? []) {
      if (!c.reviewed_at || new Date(c.reviewed_at).getTime() < weekAgo) continue;
      budgetItems.push({
        key: `ms${c.id}`,
        text: `${c.project_code} · ${c.milestone_title}: change ${c.status === "confirmed" ? `confirmed by RIUH ${c.reviewed_by_name ?? ""}` : "returned by RIUH"}`,
        sub: c.status === "confirmed" ? `Edited by ${c.submitted_by_name}` : c.review_remarks || "Returned",
        link: `/milestone-changes?status=${c.status}`,
        area: "Work Plan",
      });
    }
  }
  const total = alerts.length + budgetItems.length;
  const [savedSeen, setSavedSeen] = useState<{ user: number; keys: Set<string> } | null>(null);
  const [openNew, setOpenNew] = useState<Set<string>>(() => new Set());
  const seen = savedSeen && savedSeen.user === userId ? savedSeen.keys : userId ? loadSeen(userId) : new Set<string>();
  const allKeys = [...budgetItems.map((n) => n.key), ...alerts.map(alertKey)];
  const unseen = unseenKeys(allKeys, seen);
  const toggleBell = () => {
    if (!notifOpen && userId) {
      setOpenNew(unseen);
      saveSeen(userId, allKeys);
      setSavedSeen({ user: userId, keys: new Set(allKeys) });
    }
    setNotifOpen(!notifOpen);
  };
  const newTag = <span className="ml-1 px-1.5 py-px rounded text-[10px] font-bold text-white align-middle" style={{ background: "#ef4444" }}>New</span>;

  return (
    <header
      className="flex items-center justify-between px-4 lg:px-6 py-3 border-b shrink-0"
      style={{ background: "white", borderColor: "#e2e8f0" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-lg"
          style={{ color: "#64748b" }}
          aria-label="Open navigation"
        >
          <Menu size={20} aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="font-black text-base lg:text-lg truncate" style={{ color: "#0d2a5e" }}>{title}</h1>
          {isLoading ? (
            <div className="mt-1 h-3 w-48 rounded animate-pulse hidden sm:block" style={{ background: "#e2e8f0" }} />
          ) : (
            <p className="text-xs hidden sm:block truncate" style={{ color: "#94a3b8" }}>{scopeSubtitle(user)}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            onClick={toggleBell}
            className="relative p-2 rounded-xl transition-colors hover:bg-slate-100"
            style={{ color: "#64748b" }}
            aria-label={unseen.size > 0 ? `Notifications, ${unseen.size} new` : "Notifications"}
          >
            <Bell size={20} aria-hidden="true" />
            {unseen.size > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ background: "#ef4444" }} />}
          </button>
          {notifOpen && (
            <div
              className="absolute right-0 top-full mt-2 rounded-2xl shadow-2xl border z-50 overflow-hidden"
              style={{ background: "white", borderColor: "#e2e8f0", width: "340px", maxWidth: "calc(100vw - 2rem)" }}
            >
              <div
                className="px-4 py-3 flex items-center justify-between border-b"
                style={{ borderColor: "#e2e8f0", background: "#f8fafc" }}
              >
                <div>
                  <p className="font-bold text-sm" style={{ color: "#0d2a5e" }}>Notifications</p>
                  {inbox && (
                    <p className="text-xs" style={{ color: "#94a3b8" }}>
                      Live · as of {inbox.as_of}
                    </p>
                  )}
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full text-white font-semibold" style={{ background: openNew.size ? "#ef4444" : "#94a3b8" }}>
                  {openNew.size > 0 ? `${openNew.size} new · ${total}` : total}
                </span>
              </div>
              {budgetItems.length > 0 && (
                <ul className="divide-y divide-slate-100 border-b" style={{ borderColor: "#e2e8f0" }}>
                  {budgetItems.map((n) => (
                    <li
                      key={n.key}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(n.link);
                      }}
                      className="px-4 py-3 flex gap-3 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-red-400" />
                      <div>
                        <p className="text-xs leading-relaxed" style={{ color: "#334155" }}>{n.text}{openNew.has(n.key) && newTag}</p>
                        <p className="text-xs mt-0.5" style={{ color: "#94a3b8" }}>{n.area} · {n.sub}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {alerts.length === 0 ? (
                <p className="px-4 py-6 text-xs text-center" style={{ color: "#94a3b8" }}>
                  {inbox ? "No risk alerts in your scope." : "Loading alerts…"}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {alerts.map((n) => (
                    <li
                      key={n.kind === "milestone" ? `m${n.milestone}` : `p${n.project}`}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(n.link);
                      }}
                      className="px-4 py-3 flex gap-3 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.type === "danger" ? "bg-red-400" : "bg-amber-400"}`} />
                      <div>
                        <p className="text-xs leading-relaxed" style={{ color: "#334155" }}>{n.text}{openNew.has(alertKey(n)) && newTag}</p>
                        <p className="text-xs mt-0.5 capitalize" style={{ color: "#94a3b8" }}>
                          {n.kind === "milestone" ? "Work plan · overdue milestone" : `${n.risk_level} risk · score ${n.risk_score}`}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <div className="px-4 py-3 border-t" style={{ borderColor: "#e2e8f0" }}>
                <button
                  onClick={() => {
                    setNotifOpen(false);
                    navigate("/risks");
                  }}
                  className="text-xs font-bold"
                  style={{ color: "#0891b2" }}
                >
                  View risk management →
                </button>
              </div>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="hidden md:block h-11 w-40 rounded-xl animate-pulse" style={{ background: "#e2e8f0" }} />
        ) : (
          <button
            type="button"
            onClick={() => navigate("/profile")}
            title="My profile"
            className="hidden md:flex items-center gap-2.5 px-3 py-2 rounded-xl text-left"
            style={{ background: roleStyle.bg, border: `1px solid ${roleStyle.color}30` }}
          >
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ background: roleStyle.color }}
            >
              {initialsFrom(personName(user))}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold leading-tight truncate max-w-[180px]" style={{ color: "#0d2a5e" }}>
                {personName(user) || "—"}
              </p>
              <p className="text-xs leading-tight font-semibold" style={{ color: roleStyle.color }}>
                {user?.role ? roleLabel(user.role) : "Role pending"}
              </p>
            </div>
          </button>
        )}
      </div>
    </header>
  );
}
