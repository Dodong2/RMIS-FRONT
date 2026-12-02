import { Download } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import type { ExportSection } from "../../lib/exportFiles";
import { notify } from "../../lib/notify";
import { reportErrorMessage, reportsApi, type AnalyticsExportFormat } from "../../lib/reportsApi";
import { ANALYTICS_EXPORT_ROLE_CODES } from "../../lib/roles";

const LABELS: Record<AnalyticsExportFormat, string> = { xlsx: "Excel", pdf: "PDF", docx: "Word" };
const COLORS: Record<AnalyticsExportFormat, string> = { xlsx: "#059669", pdf: "#dc2626", docx: "#1d4ed8" };

export function AnalyticsExportButton({
  title,
  scope,
  sections,
  formats = ["pdf", "docx"],
  label = "Export",
}: {
  title: string;
  scope: string;
  sections: () => ExportSection[];
  formats?: AnalyticsExportFormat[];
  label?: string;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState<AnalyticsExportFormat | null>(null);
  if (!ANALYTICS_EXPORT_ROLE_CODES.includes(user?.role?.code ?? "")) return null;

  const run = async (format: AnalyticsExportFormat, label: string) => {
    setBusy(format);
    try {
      await reportsApi.exportAnalytics({ title, scope, sections: sections() }, format);
      notify.success(`${title} downloaded as ${label}.`);
    } catch (err) {
      notify.error(await reportErrorMessage(err, `Could not export ${title} as ${label}.`));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex justify-end">
      <div className="flex items-center gap-1 rounded-xl border p-1" style={{ borderColor: "#e2e8f0", background: "white" }}>
        <span className="flex items-center gap-1 px-2 text-xs font-bold" style={{ color: "#64748b" }}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
        {formats.map((format) => (
          <button
            key={format}
            type="button"
            onClick={() => run(format, LABELS[format])}
            disabled={busy !== null}
            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white disabled:opacity-50"
            style={{ background: COLORS[format] }}
          >
            {busy === format ? "Exporting…" : LABELS[format]}
          </button>
        ))}
      </div>
    </div>
  );
}
