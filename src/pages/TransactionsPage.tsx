import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AppShell } from "../components/layout/AppShell";
import { NoActualData } from "../components/common/NoActualData";
import { Pager, SectionCard, SkeletonRows, TableHead } from "../components/common/proto";
import { budgetApi } from "../lib/budgetApi";
import { notify } from "../lib/notify";
import { INPUT_CLS, INPUT_STYLE } from "../lib/protoStyles";
import { reportErrorMessage } from "../lib/reportsApi";
import { roleLabel } from "../lib/roles";
import type { TransactionFilters } from "../types/budget";

const PAGE_SIZE = 20;
const COLS = ["Date", "Project", "College", "Project Leader", "By", "Action", "Details", "Amount"];

function eventLabel(code: string) {
  return code
    .split("_")
    .map((w) => (w === "LIB" ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(" ");
}

const peso = (v: string | null) => (v == null ? "—" : `₱${Number(v).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`);

export default function TransactionsPage() {
  const [filters, setFilters] = useState<TransactionFilters>({});
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState<"" | "xlsx" | "pdf">("");
  const params = { ...filters, page, page_size: PAGE_SIZE };
  const list = useQuery({ queryKey: ["transactions", params], queryFn: () => budgetApi.getTransactions(params), placeholderData: keepPreviousData });
  const choices = useQuery({ queryKey: ["transaction-filters"], queryFn: budgetApi.getTransactionFilters });

  const set = (key: keyof TransactionFilters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value || undefined }));
    setPage(1);
  };
  const exportAs = async (fmt: "xlsx" | "pdf") => {
    setExporting(fmt);
    try {
      await budgetApi.exportTransactions(filters, fmt);
    } catch (err) {
      notify.error(await reportErrorMessage(err, "Could not export the transactions."));
    } finally {
      setExporting("");
    }
  };

  const total = list.data?.count ?? 0;
  const rows = list.data?.results ?? [];
  const c = choices.data;
  const select = (key: keyof TransactionFilters, label: string, options: { value: string; label: string }[]) => (
    <select aria-label={label} value={filters[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={INPUT_CLS} style={INPUT_STYLE}>
      <option value="">All {label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );

  return (
    <AppShell title="Transactions">
      <div className="space-y-5 animate-fade-in">
        <SectionCard
          title="Transactions"
          aside={
            <div className="flex gap-2">
              {(["xlsx", "pdf"] as const).map((fmt) => (
                <button key={fmt} disabled={!!exporting || total === 0} onClick={() => exportAs(fmt)} className="px-3 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50" style={{ background: fmt === "xlsx" ? "#059669" : "#dc2626" }}>
                  {exporting === fmt ? "Exporting…" : `Export ${fmt === "xlsx" ? "Excel" : "PDF"}`}
                </button>
              ))}
            </div>
          }
        >
          <p className="px-4 pt-3 text-xs" style={{ color: "#64748b" }}>
            Approved and processed LIB, procurement, realignment and disbursement actions of your campus projects. Exports follow the filters.
          </p>
          <div className="grid gap-3 p-4 md:grid-cols-3 lg:grid-cols-4">
            <input aria-label="Search" placeholder="Search NTP, title, name or description" value={filters.q ?? ""} onChange={(e) => set("q", e.target.value)} className={INPUT_CLS} style={INPUT_STYLE} />
            {select("project", "projects", (c?.projects ?? []).map((p) => ({ value: String(p.id), label: `${p.project_code} — ${p.project_title}` })))}
            {select("college", "colleges", (c?.colleges ?? []).map((v) => ({ value: v, label: v })))}
            {select("leader", "Project Leaders", (c?.leaders ?? []).map((u) => ({ value: String(u.id), label: u.name })))}
            {select("event", "actions", (c?.events ?? []).map((v) => ({ value: v, label: eventLabel(v) })))}
            <label className="text-xs font-semibold" style={{ color: "#64748b" }}>
              From
              <input type="date" value={filters.date_from ?? ""} onChange={(e) => set("date_from", e.target.value)} className={INPUT_CLS} style={INPUT_STYLE} />
            </label>
            <label className="text-xs font-semibold" style={{ color: "#64748b" }}>
              To
              <input type="date" value={filters.date_to ?? ""} onChange={(e) => set("date_to", e.target.value)} className={INPUT_CLS} style={INPUT_STYLE} />
            </label>
          </div>

          {list.isPending ? (
            <SkeletonRows rows={5} />
          ) : list.isError ? (
            <NoActualData message="Could not load the transactions." hint="Check your connection and refresh." />
          ) : rows.length === 0 ? (
            <NoActualData message="No transactions match these filters." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <TableHead cols={COLS} />
                  <tbody>
                    {rows.map((t) => (
                      <tr key={t.id} className="border-t align-top" style={{ borderColor: "#f1f5f9" }}>
                        <td className="px-4 py-3 whitespace-nowrap">{t.display_time}</td>
                        <td className="px-4 py-3 min-w-[180px]">
                          <p className="font-bold" style={{ color: "#0d2a5e" }}>{t.project_code || `#${t.project_ref}`}</p>
                          <p style={{ color: "#64748b" }}>{t.project_title}{t.project == null && " (deleted)"}</p>
                        </td>
                        <td className="px-4 py-3">{t.college || "—"}</td>
                        <td className="px-4 py-3">{t.project_leader || "—"}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{t.actor_name}</p>
                          <p style={{ color: "#64748b" }}>{roleLabel({ code: t.actor_role })}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap font-semibold">{eventLabel(t.event)}</td>
                        <td className="px-4 py-3 min-w-[220px]">
                          {t.description}
                          {t.remarks && <p className="mt-1" style={{ color: "#64748b" }}>Remarks: {t.remarks}</p>}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right">{peso(t.amount)}</td>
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
