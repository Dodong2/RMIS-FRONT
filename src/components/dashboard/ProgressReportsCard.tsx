import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { monitoringApi } from "../../lib/monitoringApi";

export function ProgressReportsCard() {
  const all = useQuery({ queryKey: ["progress-reports", { page_size: 1 }], queryFn: () => monitoringApi.getProgressReports({ page_size: 1 }) });
  return (
    <div className="rounded-2xl border bg-white p-4 flex items-center justify-between gap-3 flex-wrap mb-5" style={{ borderColor: "#e2e8f0" }}>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "#64748b" }}>Project Progress Reports</p>
        <p className="text-sm" style={{ color: "#334155" }}>
          <span className="text-lg font-black" style={{ color: "#0d2a5e" }}>{all.data?.count.toLocaleString("en-PH") ?? "…"}</span> projects in your scope
        </p>
      </div>
      <Link to="/progress-reports" className="px-3 py-2 rounded-xl text-xs font-bold text-white" style={{ background: "#0891b2" }}>
        Open Progress Reports
      </Link>
    </div>
  );
}
