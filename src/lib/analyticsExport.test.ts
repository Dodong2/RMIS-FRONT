import { describe, expect, it } from "vitest";
import { countRows, pctText } from "../components/analytics/format";
import { analyticsPayload } from "./reportsApi";
import { ANALYTICS_EXPORT_ROLE_CODES } from "./roles";

const doc = {
  title: "Analytics — Budget",
  scope: "All campuses · All colleges",
  sections: [{ heading: "Summary", head: ["Metric", "Value"], body: [["Total Budget", "₱1,250,000"], ["Projects", 4]] }],
};

describe("Analytics export (client Task 95)", () => {
  it("is offered to RIUH and the roles above it only", () => {
    expect(ANALYTICS_EXPORT_ROLE_CODES).toEqual(["system_admin", "vprei", "university_admin", "crc_chair", "riuh"]);
    for (const role of ["finance_budget", "procurement_officer_lib", "project_leader", "project_staff"]) {
      expect(ANALYTICS_EXPORT_ROLE_CODES).not.toContain(role);
    }
  });

  it("spells out the peso sign for the PDF and keeps it for Word", () => {
    expect(analyticsPayload(doc, "pdf").sections[0].body).toEqual([["Total Budget", "PHP 1,250,000"], ["Projects", "4"]]);
    expect(analyticsPayload(doc, "docx")).toBe(doc);
  });

  it("lists counts largest first and leaves an all-zero count empty, like the chart", () => {
    expect(countRows({ filed: 1, adopted: 3, disclosed: 0 }, (k) => k.toUpperCase())).toEqual([["ADOPTED", 3], ["FILED", 1], ["DISCLOSED", 0]]);
    expect(countRows({ filed: 0 }, (k) => k)).toEqual([]);
    expect(countRows({}, (k) => k)).toEqual([]);
  });

  it("shows a missing percentage as a dash and rounds the rest", () => {
    expect(pctText(null)).toBe("—");
    expect(pctText(66.6)).toBe("67%");
  });
});
