import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RiskAlert } from "../types/risk";
import { alertKey, loadSeen, saveSeen, unseenKeys } from "./bellSeen";

const risk = (project: number, risk_level: string) => ({ kind: "risk", project, risk_level }) as RiskAlert;
const milestone = (id: number) => ({ kind: "milestone", project: 1, milestone: id }) as RiskAlert;

describe("bell seen state (Task 103)", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
    });
  });

  it("keys a risk alert by project and level, so a higher level is new again", () => {
    expect(alertKey(risk(5, "high"))).toBe("risk:5:high");
    expect(alertKey(risk(5, "critical"))).not.toBe(alertKey(risk(5, "high")));
    expect(alertKey(milestone(9))).toBe("ms:9");
  });

  it("counts only the keys not seen at the last open, per user", () => {
    saveSeen(1, ["risk:5:high", "ms:9"]);
    expect([...unseenKeys(["risk:5:high", "ms:9", "lib3:endorsed"], loadSeen(1))]).toEqual(["lib3:endorsed"]);
    expect(loadSeen(2).size).toBe(0);
  });

  it("treats everything as new when nothing was saved or storage is broken", () => {
    window.localStorage.setItem("rmis.bell.seen.1", "not json");
    expect([...unseenKeys(["a", "b"], loadSeen(1))]).toEqual(["a", "b"]);
  });
});
