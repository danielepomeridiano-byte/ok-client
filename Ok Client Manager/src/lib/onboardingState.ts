"use client";

export const MANAGER_ONBOARDING_STORAGE_KEY =
  "okclient_manager_onboarding_done_v1";
export const MANAGER_ONBOARDING_ACCOUNTS_KEY =
  "okclient_manager_onboarding_accounts_v1";

function readCompletedAccounts(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MANAGER_ONBOARDING_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x.length > 0)
      : [];
  } catch {
    return [];
  }
}

export function hasSeenManagerOnboarding(accountId?: string | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (accountId) {
      const completed = readCompletedAccounts();
      if (completed.includes(accountId)) return true;
    }
    return window.localStorage.getItem(MANAGER_ONBOARDING_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markManagerOnboardingSeen(accountId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MANAGER_ONBOARDING_STORAGE_KEY, "1");
    if (accountId && accountId.trim()) {
      const existing = readCompletedAccounts();
      if (!existing.includes(accountId.trim())) {
        const next = [...existing.slice(-19), accountId.trim()];
        window.localStorage.setItem(
          MANAGER_ONBOARDING_ACCOUNTS_KEY,
          JSON.stringify(next)
        );
      }
    }
  } catch {
    // ignore storage quota / private mode errors
  }
}
