import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { budgetApi } from "../../lib/budgetApi";

function monthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function TransactionsCard() {
  const all = useQuery({ queryKey: ["transactions", { page_size: 1 }], queryFn: () => budgetApi.getTransactions({ page_size: 1 }) });
  const month = useQuery({
    queryKey: ["transactions", { page_size: 1, date_from: monthStart() }],
    queryFn: () => budgetApi.getTransactions({ page_size: 1, date_from: monthStart() }),
  });
  const n = (v?: number) => (v == null ? "…" : v.toLocaleString("en-PH"));
  return (
    <div className="rounded-2xl border bg-white p-4 flex items-center justify-between gap-3 flex-wrap mb-5" style={{ borderColor: "#e2e8f0" }}>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "#64748b" }}>Transactions</p>
        <p className="text-sm" style={{ color: "#334155" }}>
          <span className="text-lg font-black" style={{ color: "#0d2a5e" }}>{n(month.data?.count)}</span> this month · {n(all.data?.count)} in total
        </p>
      </div>
      <Link to="/transactions" className="px-3 py-2 rounded-xl text-xs font-bold text-white" style={{ background: "#0891b2" }}>
        Open Transactions
      </Link>
    </div>
  );
}
