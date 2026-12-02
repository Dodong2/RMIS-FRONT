import { useState } from "react";
import { NoActualData } from "../common/NoActualData";
import { SectionCard } from "../common/proto";
import { INPUT_CLS, INPUT_STYLE } from "../../lib/protoStyles";
import { nameOf, projectsByLeader } from "../../lib/workplan";
import { MilestoneChangesPanel } from "../../pages/MilestoneChangesPage";
import type { Project } from "../../types/research";

interface MilestoneManagementProps {
  projects: Project[];
  initialStatus: string;
  initialLeader?: number | null;
  initialProject?: number | null;
  onOpen: (id: number, leader: number | null) => void;
}

export function MilestoneManagement({ projects, initialStatus, initialLeader = null, initialProject = null, onOpen }: MilestoneManagementProps) {
  const [q, setQ] = useState("");
  const [leaderId, setLeaderId] = useState<number | null>(initialLeader);
  const [projectId, setProjectId] = useState<number | null>(initialProject);
  const groups = projectsByLeader(projects, q);
  const group = groups.find((g) => g.leader.id === leaderId);
  const project = group?.projects.find((p) => p.id === projectId);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-[280px_1fr]">
        <SectionCard title="Project Leaders">
          <div className="p-3">
            <input
              aria-label="Search project title"
              placeholder="Search project title or NTP"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className={INPUT_CLS}
              style={INPUT_STYLE}
            />
          </div>
          {groups.length === 0 ? (
            <NoActualData message="No project matches this search." />
          ) : (
            <ul className="max-h-[420px] overflow-y-auto">
              {groups.map((g) => (
                <li key={g.leader.id}>
                  <button
                    onClick={() => { setLeaderId(g.leader.id); setProjectId(null); }}
                    className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-left text-sm border-t"
                    style={{ borderColor: "#f1f5f9", background: g.leader.id === leaderId ? "#e0f2fe" : "white", color: "#0d2a5e" }}
                  >
                    <span className="font-semibold">{nameOf(g.leader)}</span>
                    <span className="text-xs font-mono" style={{ color: "#64748b" }}>{g.projects.length}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title={group ? `Projects of ${nameOf(group.leader)}` : "Projects"}>
          {!group ? (
            <NoActualData message="Select a Project Leader to see their projects." />
          ) : (
            <div className="p-4 space-y-2">
              {group.projects.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setProjectId(p.id)}
                  className="rounded-xl p-3 cursor-pointer flex items-start justify-between gap-3"
                  style={{ border: `1px solid ${p.id === projectId ? "#0891b2" : "#e2e8f0"}`, background: p.id === projectId ? "#f0f9ff" : "white" }}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded" style={{ background: "#e0f2fe", color: "#0369a1" }}>{p.project_code}</span>
                    <p className="font-bold text-sm mt-1" style={{ color: "#0d2a5e" }}>{p.title}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); onOpen(p.id, leaderId); }}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold text-white"
                    style={{ background: "#0d2a5e" }}
                  >
                    Open Work Plan
                  </button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {project && <p className="text-xs font-semibold" style={{ color: "#64748b" }}>Milestone Changes for {project.project_code} · {project.title}</p>}
      <MilestoneChangesPanel key={project?.id ?? 0} projectId={project?.id} initialStatus={project ? "" : initialStatus} />
    </div>
  );
}
