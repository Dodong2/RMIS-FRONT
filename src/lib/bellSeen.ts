import type { RiskAlert } from "../types/risk";

const storageKey = (userId: number) => `rmis.bell.seen.${userId}`;

export function alertKey(alert: RiskAlert): string {
  return alert.kind === "milestone" ? `ms:${alert.milestone}` : `risk:${alert.project}:${alert.risk_level}`;
}

export function loadSeen(userId: number): Set<string> {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function saveSeen(userId: number, keys: string[]): void {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(keys));
  } catch {
    /* no storage: every item stays new, like before Task 103 */
  }
}

export function unseenKeys(keys: string[], seen: Set<string>): Set<string> {
  return new Set(keys.filter((k) => !seen.has(k)));
}
