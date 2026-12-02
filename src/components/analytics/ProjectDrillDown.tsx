import { X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import type { AnalyticsExportFormat } from "../../lib/reportsApi";
import { ANALYTICS_EXPORT_ROLE_CODES } from "../../lib/roles";
import { AnalyticsExportButton } from "../reports/AnalyticsExportButton";
import { DRILL_HEAD, drillCells, drillSections, type DrillExtra, type DrillGroup } from "./drillDown";
import { ChartCard, EmptyChart } from "./ProtoCharts";

// Client Tasks 96-98: the projects behind one clicked bar, with an export of that bar or of every bar.
export function ProjectDrillDown({
  noun,
  selected,
  groups,
  allLabel,
  exportTitle,
  exportScope,
  formats,
  onClose,
  className = "",
  extra,
}: {
  noun: string;
  selected: DrillGroup;
  groups: DrillGroup[];
  allLabel: string;
  exportTitle: string;
  exportScope: string;
  formats: AnalyticsExportFormat[];
  onClose: () => void;
  className?: string;
  extra?: DrillExtra;
}) {
  const { user } = useAuth();
  const canExport = ANALYTICS_EXPORT_ROLE_CODES.includes(user?.role?.code ?? "");
  const [all, setAll] = useState(false);
  const sections = () => drillSections(all ? groups : [selected], noun, extra);
  const title = all ? `${exportTitle} — ${allLabel}` : `${exportTitle} — ${selected.label}`;
  const toggle = (on: boolean) => ({ background: all === on ? "#0d2a5e" : "transparent", color: all === on ? "white" : "#64748b" });

  return (
    <ChartCard
      title={`${noun}: ${selected.label} · ${selected.rows.length} project${selected.rows.length === 1 ? "" : "s"}`}
      className={className}
      aside={
        <button type="button" onClick={onClose} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold hover:bg-slate-100" style={{ color: "#64748b" }}>
          <X className="h-3.5 w-3.5" aria-hidden="true" /> Close
        </button>
      }
    >
      {canExport && (
      <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center gap-1 rounded-xl border p-1" style={{ borderColor: "#e2e8f0" }} role="group" aria-label="Export scope">
          <button type="button" onClick={() => setAll(false)} aria-pressed={!all} className="rounded-lg px-3 py-1.5 text-xs font-bold" style={toggle(false)}>
            {selected.label}
          </button>
          <button type="button" onClick={() => setAll(true)} aria-pressed={all} className="rounded-lg px-3 py-1.5 text-xs font-bold" style={toggle(true)}>
            {allLabel}
          </button>
        </div>
        <AnalyticsExportButton title={title} scope={exportScope} sections={sections} formats={formats} />
      </div>
      )}
      {selected.rows.length === 0 ? (
        <EmptyChart message="No projects in this category for the selected filters." />
      ) : (
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "#f0f4f8" }}>
                {(extra ? [...DRILL_HEAD, extra.head] : DRILL_HEAD).map((h) => (
                  <th key={h} className="px-3 py-2 text-left text-xs font-bold uppercase tracking-wide" style={{ color: "#64748b" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {selected.rows.map((r) => {
                const [name, budget, campus, college, leader, completion] = drillCells(r);
                return (
                  <tr key={r.project} className="border-t hover:bg-slate-50" style={{ borderColor: "#f1f5f9" }}>
                    <td className="px-3 py-2.5 text-xs max-w-[280px]">
                      <p className="line-clamp-2 font-medium" style={{ color: "#0d2a5e" }} title={name}>{name}</p>
                      <p className="font-mono text-[10px]" style={{ color: "#0891b2" }}>{r.project_code}</p>
                    </td>
                    <td className="px-3 py-2.5 text-xs font-bold whitespace-nowrap" style={{ color: "#0d2a5e" }}>{budget}</td>
                    <td className="px-3 py-2.5 text-xs" style={{ color: "#475569" }}>{campus}</td>
                    <td className="px-3 py-2.5 text-xs max-w-[200px]" style={{ color: "#475569" }}>{college}</td>
                    <td className="px-3 py-2.5 text-xs" style={{ color: "#475569" }}>{leader}</td>
                    <td className="px-3 py-2.5 text-xs font-bold whitespace-nowrap" style={{ color: "#059669" }}>{completion}</td>
                    {extra && <td className="px-3 py-2.5 text-xs" style={{ color: "#475569" }}>{extra.cell(r)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </ChartCard>
  );
}
