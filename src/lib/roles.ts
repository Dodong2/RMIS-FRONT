/**
 * Mirrors accounts/management/commands/seed_roles.py.
 *
 * Permission checks are written against `tier`, never against `code` — same rule
 * the backend's HasAccess class follows. Nine roles since 2026-10-27: DRD merged
 * into CRC/CRD (crc_chair), Program and Study Leaders into project_leader.
 *
 * Keep this file in sync whenever the client revises the role list.
 */

export type RoleTier =
  | "system_admin"
  | "institution_oversight"
  | "campus_coordination"
  | "college_oversight"
  | "finance"
  | "procurement"
  | "project_management"
  | "study_management"
  | "execution";

export interface RoleMeta {
  code: string;
  name: string;
  tier: RoleTier;
  /** One line the user reads on their own dashboard. Written for them, not for us. */
  scopeLine: string;
}

export const ROLE_META: Record<string, RoleMeta> = {
  system_admin: {
    code: "system_admin",
    name: "System Admin",
    tier: "system_admin",
    scopeLine: "Full system access across all campuses and colleges",
  },
  vprei: {
    code: "vprei",
    name: "VP for REI",
    tier: "institution_oversight",
    scopeLine: "Institution-wide research oversight",
  },
  university_admin: {
    code: "university_admin",
    name: "University Administration",
    tier: "institution_oversight",
    scopeLine: "Institution-wide research oversight",
  },
  crc_chair: {
    code: "crc_chair",
    name: "CRC/CRD",
    tier: "campus_coordination",
    scopeLine: "Research coordination across your campus",
  },
  riuh: {
    code: "riuh",
    name: "RIUH",
    tier: "college_oversight",
    scopeLine: "Research oversight within your college",
  },
  finance_budget: {
    code: "finance_budget",
    name: "Finance/Accounting/Budget",
    tier: "finance",
    scopeLine: "Budget monitoring and disbursement review",
  },
  procurement_officer_lib: {
    code: "procurement_officer_lib",
    name: "Procurement Officer - LIB",
    tier: "procurement",
    scopeLine: "Procurement requests and supplier records",
  },
  project_leader: {
    code: "project_leader",
    name: "Project Leader/Program Leader/Study Leader",
    tier: "project_management",
    scopeLine: "Projects you lead",
  },
  project_staff: {
    code: "project_staff",
    name: "Project Staff",
    tier: "execution",
    scopeLine: "Tasks and activities assigned to you",
  },
};

/**
 * The backend's RoleSerializer currently returns { id, code, name } only. Until
 * `tier` is added there, resolve it from the table above. Once the serializer
 * sends `tier`, that value wins and this lookup becomes the fallback.
 */
export function resolveTier(role?: { code?: string; tier?: string } | null): RoleTier | null {
  if (!role) return null;
  if (role.tier) return role.tier as RoleTier;
  if (role.code && ROLE_META[role.code]) return ROLE_META[role.code].tier;
  return null;
}

export function roleLabel(role?: { code?: string; name?: string } | null): string {
  if (!role) return "No role assigned";
  return role.name ?? ROLE_META[role.code ?? ""]?.name ?? role.code ?? "Unknown role";
}

export function roleScopeLine(role?: { code?: string } | null): string {
  if (!role?.code) return "Waiting for a role assignment";
  return ROLE_META[role.code]?.scopeLine ?? "";
}

export function personName(u?: { email: string; full_name?: string; first_name?: string; last_name?: string } | null): string {
  if (!u) return "";
  return u.full_name || `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() || u.email;
}

/** Two-letter monogram for the avatar, from the email or full name. */
export function initialsFrom(value?: string | null): string {
  if (!value) return "??";
  const name = value.includes("@") ? value.split("@")[0] : value;
  const parts = name.split(/[.\s_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}
/**
 * Mirrors research_projects/views.py. Client decision 2026-09-29 (Option A): CRC Chair, DRD and RIUH register
 * programs/projects/studies (incl. Excel import). Client meeting 2026-10-01 added the Project Leader back, for
 * projects they lead only. Leaders edit their own records, and the backend blocks them from changing the project
 * code, lead, or program. Client 2026-10-24: the CRC Chair reviews submitted projects and no longer registers them,
 * but keeps editing (e.g. the Closure status).
 */
export const REGISTRATION_ROLE_CODES = ["system_admin", "riuh", "project_leader"];
export const PROJECT_EDIT_ROLE_CODES = REGISTRATION_ROLE_CODES;
/** Client 2026-10-20: Project Management is not for Project Staff; they reach their work through Personnel & Tasks. */
// Client Task 76: only these roles open the Decision Support System (backend dss.view).
export const DSS_VIEW_ROLE_CODES = ["system_admin", "vprei", "university_admin", "crc_chair"];
export const COMPLIANCE_ROLE_CODES = ["system_admin", "vprei", "university_admin"];
// Client Task 82 (2026-11-18): Procurement Analytics; matches the backend's procurement.view_analytics.
// Client Task 88 (2026-11-27): Transactions page, campus-scoped on the backend (transactions.view)
export const TRANSACTIONS_ROLE_CODES = ["system_admin", "finance_budget", "procurement_officer_lib"];
// Client Task 89 (2026-11-27): Project Progress Reports page (progress_reports.view)
export const PROGRESS_REPORT_ROLE_CODES = ["system_admin", "project_leader", "riuh", "crc_chair"];
// Client Task 90 (2026-11-27): Milestone Changes (milestone_changes.view / .review)
export const MILESTONE_CHANGE_ROLE_CODES = ["system_admin", "project_leader", "riuh", "crc_chair"];
export const MILESTONE_CHANGE_REVIEW_ROLE_CODES = ["system_admin", "riuh"];
export const PROCUREMENT_ANALYTICS_ROLE_CODES = ["system_admin", "procurement_officer_lib", "university_admin"];
// Client Task 95 (2026-12-02): Export PDF/Word on analytics pages, RIUH and up (backend analytics.export)
export const ANALYTICS_EXPORT_ROLE_CODES = ["system_admin", "vprei", "university_admin", "crc_chair", "riuh"];
export const PROJECT_PAGE_ROLE_CODES = Object.keys(ROLE_META).filter((code) => code !== "project_staff");
