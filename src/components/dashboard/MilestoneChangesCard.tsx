import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { researchApi } from "../../lib/researchApi";

export function MilestoneChangesCard() {
  const pending = useQuery({
    queryKey: ["milestone-changes", { status: "pending", page_size: 1 }],
    queryFn: () => researchApi.getMilestoneChanges({ status: "pending", page_size: 1 }),
  });
  return (
    <div className="rounded-2xl border bg-white p-4 flex items-center justify-between gap-3 flex-wrap mb-5" style={{ borderColor: "#e2e8f0" }}>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "#64748b" }}>Milestone Changes</p>
        <p className="text-sm" style={{ color: "#334155" }}>
          <span className="text-lg font-black" style={{ color: "#b45309" }}>{pending.data?.count.toLocaleString("en-PH") ?? "…"}</span> waiting for RIUH confirmation
        </p>
      </div>
      <Link to="/milestone-changes?status=pending" className="px-3 py-2 rounded-xl text-xs font-bold text-white" style={{ background: "#0891b2" }}>
        Open Milestone Changes
      </Link>
    </div>
  );
}
