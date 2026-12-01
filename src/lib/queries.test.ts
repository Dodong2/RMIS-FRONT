import { describe, expect, it } from "vitest";
import { BELL_STALE_MS, STATUS_SYNC, budgetsQuery, documentsQuery, projectsQuery, riskAlertsQuery } from "./queries";

describe("status sync fallback (Task 21, 2026-10-30)", () => {
  it("refetches projects and budgets on tab focus and every minute", () => {
    for (const options of [projectsQuery, budgetsQuery(), budgetsQuery(7)]) {
      expect(options.refetchOnWindowFocus).toBe(true);
      expect(options.refetchInterval).toBe(60_000);
    }
    expect(STATUS_SYNC.refetchInterval).toBe(60_000);
  });

  it("leaves other queries on the app defaults", () => {
    const docs = documentsQuery({ project: 1 });
    expect(docs.refetchOnWindowFocus).toBeUndefined();
    expect(docs.refetchInterval).toBeUndefined();
  });
});

describe("bell cache (Task 1B, 2026-12-01)", () => {
  it("keeps risk alerts for a minute, per user", () => {
    expect(BELL_STALE_MS).toBe(60_000);
    expect(riskAlertsQuery(5).staleTime).toBe(BELL_STALE_MS);
    expect(riskAlertsQuery(5).queryKey).toEqual(["risk-alerts", 5]);
    expect(riskAlertsQuery(6).queryKey).not.toEqual(riskAlertsQuery(5).queryKey);
  });

  it("does not change the shared page queries", () => {
    expect(projectsQuery.staleTime).toBeUndefined();
    expect(budgetsQuery().staleTime).toBeUndefined();
  });
});
