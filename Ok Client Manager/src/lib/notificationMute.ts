"use client";

import { phonesMatchClient } from "@/lib/messagingStore";

export const NOTIFICATION_MUTE_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours

const STORAGE_KEY_PREFIX = "okclient_manager_muted_peers_v1:";

type MutedPeerMap = Record<string, number>;

function normalizeDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

function getStorageKey(ownerPhone: string): string {
  const digits = normalizeDigits(ownerPhone);
  return `${STORAGE_KEY_PREFIX}${digits || "default"}`;
}

function readMutedMap(ownerPhone: string, now = Date.now()): MutedPeerMap {
  if (typeof window === "undefined") return {};
  const key = getStorageKey(ownerPhone);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};

    const cleaned: MutedPeerMap = {};
    let changed = false;
    for (const [peerDigits, expiresAt] of Object.entries(
      parsed as Record<string, unknown>
    )) {
      if (
        peerDigits &&
        typeof expiresAt === "number" &&
        Number.isFinite(expiresAt) &&
        expiresAt > now
      ) {
        cleaned[peerDigits] = expiresAt;
      } else {
        changed = true;
      }
    }

    if (changed) {
      if (Object.keys(cleaned).length === 0) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, JSON.stringify(cleaned));
      }
    }

    return cleaned;
  } catch {
    return {};
  }
}

export function mutePeerNotifications(
  ownerPhone: string,
  peerPhone: string,
  durationMs = NOTIFICATION_MUTE_DURATION_MS
): number {
  const now = Date.now();
  const expiresAt = now + durationMs;
  if (typeof window === "undefined") return expiresAt;

  const peerDigits = normalizeDigits(peerPhone);
  if (!peerDigits) return expiresAt;

  const key = getStorageKey(ownerPhone);
  try {
    const map = readMutedMap(ownerPhone, now);
    for (const existingPeer of Object.keys(map)) {
      if (phonesMatchClient(existingPeer, peerDigits)) {
        delete map[existingPeer];
      }
    }
    map[peerDigits] = expiresAt;
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage errors (e.g. private mode / quota)
  }

  return expiresAt;
}

export function isPeerNotificationMuted(
  ownerPhone: string,
  peerPhone: string,
  now = Date.now()
): boolean {
  if (!peerPhone) return false;
  const map = readMutedMap(ownerPhone, now);
  for (const [mutedPeer, expiresAt] of Object.entries(map)) {
    if (expiresAt > now && phonesMatchClient(mutedPeer, peerPhone)) {
      return true;
    }
  }
  return false;
}
