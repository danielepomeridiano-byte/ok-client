"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { SharedAttachment } from "@/components/chat/ChatComposerBar";
import type { ReplyReference } from "@/components/chat/MessageActionsUI";
import type { SharedPostPreview } from "@/lib/postTypes";
import { warmAvatarUrl } from "@/lib/avatarCache";

export interface MessagingMessage {
  id: string;
  fromPhone: string;
  toPhone: string;
  senderRole: "manager" | "client";
  senderName: string;
  text: string;
  attachment?: SharedAttachment;
  attachments?: SharedAttachment[];
  postPreview?: SharedPostPreview;
  createdAt: string;
  timeLabel: string;
  editedAt?: string;
  pinned?: boolean;
  pinnedAt?: string;
  readAt?: string;
  replyTo?: ReplyReference;
  optimistic?: boolean;
}

export interface MessagingAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  username?: string;
  phone: string;
  avatarUrl?: string;
  lastSeenAt?: string;
}

export interface MessagingAlias {
  ownerPhone: string;
  contactPhone: string;
  customName: string;
}

export interface MessagingReadCursor {
  ownerPhone: string;
  peerPhone: string;
  lastReadAt: string;
}

export type LiveActivityKind = "typing" | "recording";

export interface MessagingLiveActivity {
  fromPhone: string;
  toPhone: string;
  kind: LiveActivityKind;
  updatedAt: string;
}

export interface MessagingSnapshot {
  userPhone: string;
  messages: MessagingMessage[];
  accounts: MessagingAccount[];
  aliases: MessagingAlias[];
  readCursors: MessagingReadCursor[];
  peerReadCursors: MessagingReadCursor[];
  activities: MessagingLiveActivity[];
  loaded: boolean;
  lastSyncedAt: number;
}

const EMPTY_SNAPSHOT: MessagingSnapshot = {
  userPhone: "",
  messages: [],
  accounts: [],
  aliases: [],
  readCursors: [],
  peerReadCursors: [],
  activities: [],
  loaded: false,
  lastSyncedAt: 0,
};

const STORAGE_PREFIX = "okclient_msg_snap_v1:";
const MAX_CACHED_MESSAGES = 250;
const HIGH_PRIORITY_POLL_MS = 2000;
const NORMAL_POLL_MS = 3500;
const ACTIVITY_POLL_MS = 1000;
const PRESENCE_INTERVAL_MS = 15_000;

export function phonesMatchClient(a: string, b: string): boolean {
  const na = a.replace(/\D/g, "");
  const nb = b.replace(/\D/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 9 && nb.length >= 9) {
    return na.endsWith(nb) || nb.endsWith(na);
  }
  return false;
}

function phoneKey(phone: string): string {
  return phone.replace(/\D/g, "");
}

function approvalEqual(
  a?: SharedPostPreview["approval"],
  b?: SharedPostPreview["approval"]
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  if (
    a.enabled !== b.enabled ||
    a.status !== b.status ||
    a.decidedAt !== b.decidedAt ||
    a.managerPhone !== b.managerPhone ||
    a.clientPhone !== b.clientPhone
  ) {
    return false;
  }
  const ac = Array.isArray(a.comments) ? a.comments : [];
  const bc = Array.isArray(b.comments) ? b.comments : [];
  if (ac.length !== bc.length) return false;
  if (ac.length > 0) {
    const al = ac[ac.length - 1];
    const bl = bc[bc.length - 1];
    if (
      al.id !== bl.id ||
      al.text !== bl.text ||
      al.createdAt !== bl.createdAt
    ) {
      return false;
    }
  }
  return true;
}

function messagesEqual(a: MessagingMessage[], b: MessagingMessage[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.text !== y.text ||
      x.editedAt !== y.editedAt ||
      x.pinned !== y.pinned ||
      x.readAt !== y.readAt ||
      x.optimistic !== y.optimistic ||
      (x.attachments?.length ?? 0) !== (y.attachments?.length ?? 0) ||
      !approvalEqual(x.postPreview?.approval, y.postPreview?.approval)
    ) {
      return false;
    }
  }
  return true;
}

function accountsEqual(a: MessagingAccount[], b: MessagingAccount[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id ||
      x.name !== y.name ||
      x.username !== y.username ||
      x.phone !== y.phone ||
      x.role !== y.role ||
      x.avatarUrl !== y.avatarUrl ||
      x.lastSeenAt !== y.lastSeenAt
    ) {
      return false;
    }
  }
  return true;
}

function aliasesEqual(a: MessagingAlias[], b: MessagingAlias[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].ownerPhone !== b[i].ownerPhone ||
      a[i].contactPhone !== b[i].contactPhone ||
      a[i].customName !== b[i].customName
    ) {
      return false;
    }
  }
  return true;
}

function cursorsEqual(
  a: MessagingReadCursor[],
  b: MessagingReadCursor[]
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].ownerPhone !== b[i].ownerPhone ||
      a[i].peerPhone !== b[i].peerPhone ||
      a[i].lastReadAt !== b[i].lastReadAt
    ) {
      return false;
    }
  }
  return true;
}

function activitiesEqual(
  a: MessagingLiveActivity[],
  b: MessagingLiveActivity[]
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].fromPhone !== b[i].fromPhone ||
      a[i].toPhone !== b[i].toPhone ||
      a[i].kind !== b[i].kind
    ) {
      return false;
    }
  }
  return true;
}

let currentSnapshot: MessagingSnapshot = EMPTY_SNAPSHOT;
let currentPhoneKey = "";
let lastEtag: string | null = null;
let lastActivityEtag: string | null = null;
let inFlightSync: Promise<void> | null = null;
let inFlightActivity: Promise<void> | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let pollIntervalMs = 0;
let activityTimer: ReturnType<typeof setInterval> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let visibilityInstalled = false;
let warmAvatarScope: string | null = null;

// Active subscriber reference counts
let totalSubscribers = 0;
let highPrioritySubscribers = 0;
let activitySubscribers = 0;

const listeners = new Set<() => void>();
const seenMsgIdsByPhone = new Map<string, Set<string>>();
const readInFlightByPeer = new Map<string, number>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function readCachedSnapshotFromStorage(phone: string): MessagingSnapshot | null {
  if (typeof window === "undefined") return null;
  const key = phoneKey(phone);
  if (!key) return null;
  try {
    const raw =
      window.sessionStorage.getItem(STORAGE_PREFIX + key) ||
      window.localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MessagingSnapshot>;
    if (!parsed || !Array.isArray(parsed.messages)) return null;
    return {
      userPhone: phone,
      messages: parsed.messages,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      aliases: Array.isArray(parsed.aliases) ? parsed.aliases : [],
      readCursors: Array.isArray(parsed.readCursors) ? parsed.readCursors : [],
      peerReadCursors: Array.isArray(parsed.peerReadCursors)
        ? parsed.peerReadCursors
        : [],
      activities: [],
      loaded: true,
      lastSyncedAt: typeof parsed.lastSyncedAt === "number" ? parsed.lastSyncedAt : 0,
    };
  } catch {
    return null;
  }
}

function schedulePersistSnapshot(snap: MessagingSnapshot): void {
  if (typeof window === "undefined") return;
  const key = phoneKey(snap.userPhone);
  if (!key) return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const trimmedMessages = snap.messages
        .filter((m) => !m.optimistic)
        .slice(-MAX_CACHED_MESSAGES)
        .map((m) => {
          if (!m.attachments && !m.attachment) return m;
          const stripData = (att?: SharedAttachment) =>
            att?.dataUrl && att.dataUrl.length > 4096
              ? { ...att, dataUrl: undefined }
              : att;
          return {
            ...m,
            attachment: stripData(m.attachment),
            attachments: m.attachments?.map((a) => stripData(a)!),
          };
        });
      const payload = JSON.stringify({
        userPhone: snap.userPhone,
        messages: trimmedMessages,
        accounts: snap.accounts,
        aliases: snap.aliases,
        readCursors: snap.readCursors,
        peerReadCursors: snap.peerReadCursors,
        lastSyncedAt: snap.lastSyncedAt,
      });
      window.sessionStorage.setItem(STORAGE_PREFIX + key, payload);
      window.localStorage.setItem(STORAGE_PREFIX + key, payload);
    } catch {
      // Ignore storage quota errors
    }
  }, 350);
}

function ensurePhoneActive(userPhone: string): void {
  const key = phoneKey(userPhone);
  if (!key) {
    if (currentPhoneKey) {
      currentPhoneKey = "";
      lastEtag = null;
      lastActivityEtag = null;
      currentSnapshot = EMPTY_SNAPSHOT;
      emit();
    }
    return;
  }
  if (key !== currentPhoneKey) {
    currentPhoneKey = key;
    lastEtag = null;
    lastActivityEtag = null;
    const cached = readCachedSnapshotFromStorage(userPhone);
    currentSnapshot = cached ?? {
      ...EMPTY_SNAPSHOT,
      userPhone,
    };
    emit();
  } else if (currentSnapshot.userPhone !== userPhone) {
    currentSnapshot = { ...currentSnapshot, userPhone };
  }
}

export function clearMessagingStore(userPhone?: string): void {
  if (typeof window !== "undefined") {
    try {
      if (userPhone) {
        const key = phoneKey(userPhone);
        window.sessionStorage.removeItem(STORAGE_PREFIX + key);
        window.localStorage.removeItem(STORAGE_PREFIX + key);
      } else {
        for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
          const k = window.sessionStorage.key(i);
          if (k?.startsWith(STORAGE_PREFIX)) {
            window.sessionStorage.removeItem(k);
          }
        }
        for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
          const k = window.localStorage.key(i);
          if (k?.startsWith(STORAGE_PREFIX)) {
            window.localStorage.removeItem(k);
          }
        }
      }
    } catch {
      // ignore
    }
  }
  seenMsgIdsByPhone.clear();
  readInFlightByPeer.clear();
  currentPhoneKey = "";
  lastEtag = null;
  lastActivityEtag = null;
  currentSnapshot = EMPTY_SNAPSHOT;
  emit();
}

export function getSeenMessageIdsForPhone(userPhone: string): Set<string> | null {
  const key = phoneKey(userPhone);
  if (!key) return null;
  return seenMsgIdsByPhone.get(key) ?? null;
}

export function setSeenMessageIdsForPhone(
  userPhone: string,
  ids: Set<string>
): void {
  const key = phoneKey(userPhone);
  if (!key) return;
  seenMsgIdsByPhone.set(key, ids);
}

export async function refreshMessagingNow(
  userPhone?: string,
  forceBypassEtag = false
): Promise<void> {
  const targetPhone = userPhone || currentSnapshot.userPhone;
  const key = phoneKey(targetPhone);
  if (!key) return;

  if (inFlightSync && !forceBypassEtag) {
    return inFlightSync;
  }

  let run: Promise<void> | null = null;
  run = (async () => {
    try {
      const headers: Record<string, string> = {};
      if (!forceBypassEtag && lastEtag && key === currentPhoneKey) {
        headers["If-None-Match"] = lastEtag;
      }

      const res = await fetch(
        `/api/messaging/messages?userPhone=${encodeURIComponent(targetPhone)}`,
        { headers }
      );

      if (key !== currentPhoneKey) return;

      if (res.status === 304) {
        if (!currentSnapshot.loaded) {
          currentSnapshot = {
            ...currentSnapshot,
            loaded: true,
            lastSyncedAt: Date.now(),
          };
          emit();
        }
        return;
      }

      if (!res.ok) return;

      const etag = res.headers.get("etag");
      lastEtag = etag || null;

      const data = (await res.json()) as {
        messages?: MessagingMessage[];
        accounts?: MessagingAccount[];
        aliases?: MessagingAlias[];
        readCursors?: MessagingReadCursor[];
        peerReadCursors?: MessagingReadCursor[];
        activities?: MessagingLiveActivity[];
      };

      if (key !== currentPhoneKey) return;

      const serverMessages = Array.isArray(data.messages)
        ? data.messages
        : currentSnapshot.messages;
      // Preserve in-flight optimistic messages not yet confirmed by server
      const pendingOptimistic = currentSnapshot.messages.filter(
        (m) => m.optimistic && !serverMessages.some((s) => s.id === m.id)
      );
      const mergedMessages =
        pendingOptimistic.length > 0
          ? [...serverMessages, ...pendingOptimistic]
          : serverMessages;

      const nextAccounts = Array.isArray(data.accounts)
        ? data.accounts
        : currentSnapshot.accounts;
      const nextAliases = Array.isArray(data.aliases)
        ? data.aliases
        : currentSnapshot.aliases;
      const nextReadCursors = Array.isArray(data.readCursors)
        ? data.readCursors
        : currentSnapshot.readCursors;
      const nextPeerReadCursors = Array.isArray(data.peerReadCursors)
        ? data.peerReadCursors
        : currentSnapshot.peerReadCursors;
      const nextActivities = Array.isArray(data.activities)
        ? data.activities
        : currentSnapshot.activities;

      const sameMessages = messagesEqual(currentSnapshot.messages, mergedMessages);
      const sameAccounts = accountsEqual(currentSnapshot.accounts, nextAccounts);
      const sameAliases = aliasesEqual(currentSnapshot.aliases, nextAliases);
      const sameReadCursors = cursorsEqual(
        currentSnapshot.readCursors,
        nextReadCursors
      );
      const samePeerReadCursors = cursorsEqual(
        currentSnapshot.peerReadCursors,
        nextPeerReadCursors
      );
      const sameActivities = activitiesEqual(
        currentSnapshot.activities,
        nextActivities
      );

      if (warmAvatarScope && !sameAccounts) {
        for (const acc of nextAccounts) {
          if (acc.avatarUrl) {
            void warmAvatarUrl(acc.avatarUrl, warmAvatarScope);
          }
        }
      }

      if (
        currentSnapshot.loaded &&
        sameMessages &&
        sameAccounts &&
        sameAliases &&
        sameReadCursors &&
        samePeerReadCursors &&
        sameActivities
      ) {
        return;
      }

      currentSnapshot = {
        userPhone: targetPhone,
        messages: sameMessages ? currentSnapshot.messages : mergedMessages,
        accounts: sameAccounts ? currentSnapshot.accounts : nextAccounts,
        aliases: sameAliases ? currentSnapshot.aliases : nextAliases,
        readCursors: sameReadCursors
          ? currentSnapshot.readCursors
          : nextReadCursors,
        peerReadCursors: samePeerReadCursors
          ? currentSnapshot.peerReadCursors
          : nextPeerReadCursors,
        activities: sameActivities
          ? currentSnapshot.activities
          : nextActivities,
        loaded: true,
        lastSyncedAt: Date.now(),
      };
      schedulePersistSnapshot(currentSnapshot);
      emit();
    } catch {
      // ignore transient network errors
    } finally {
      if (inFlightSync === run) {
        inFlightSync = null;
      }
    }
  })();

  inFlightSync = run;
  return run;
}

async function pollActivitiesOnce(): Promise<void> {
  const targetPhone = currentSnapshot.userPhone;
  const key = phoneKey(targetPhone);
  if (!key || inFlightActivity) return;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return;
  }

  let run: Promise<void> | null = null;
  run = (async () => {
    try {
      const headers: Record<string, string> = {};
      if (lastActivityEtag) {
        headers["If-None-Match"] = lastActivityEtag;
      }
      const res = await fetch(
        `/api/messaging/activity?userPhone=${encodeURIComponent(targetPhone)}`,
        { headers }
      );
      if (key !== currentPhoneKey) return;
      if (res.status === 304) return;
      if (!res.ok) return;

      lastActivityEtag = res.headers.get("etag") || null;
      const data = (await res.json()) as {
        activities?: MessagingLiveActivity[];
      };
      if (key !== currentPhoneKey || !Array.isArray(data.activities)) return;

      const prevList = currentSnapshot.activities;
      const endedAny = prevList.some(
        (prev) =>
          !data.activities!.some(
            (curr) =>
              phonesMatchClient(curr.fromPhone, prev.fromPhone) &&
              curr.kind === prev.kind
          )
      );

      if (!activitiesEqual(prevList, data.activities)) {
        currentSnapshot = {
          ...currentSnapshot,
          activities: data.activities,
        };
        emit();
      }

      if (endedAny) {
        void refreshMessagingNow(targetPhone, true);
      }
    } catch {
      // ignore
    } finally {
      if (inFlightActivity === run) {
        inFlightActivity = null;
      }
    }
  })();

  inFlightActivity = run;
  return run;
}

function syncPollingTimers(): void {
  if (typeof window === "undefined") return;

  if (!visibilityInstalled) {
    visibilityInstalled = true;
    const onVisible = () => {
      if (document.visibilityState === "visible" && currentPhoneKey && totalSubscribers > 0) {
        void refreshMessagingNow(currentSnapshot.userPhone);
        if (activitySubscribers > 0) {
          void pollActivitiesOnce();
        }
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    window.addEventListener("online", onVisible);
  }

  if (totalSubscribers <= 0 || !currentPhoneKey) {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
      pollIntervalMs = 0;
    }
    if (activityTimer) {
      clearInterval(activityTimer);
      activityTimer = null;
    }
    return;
  }

  const desiredInterval =
    highPrioritySubscribers > 0 ? HIGH_PRIORITY_POLL_MS : NORMAL_POLL_MS;
  if (!pollTimer || pollIntervalMs !== desiredInterval) {
    if (pollTimer) clearInterval(pollTimer);
    pollIntervalMs = desiredInterval;
    pollTimer = setInterval(() => {
      if (document.visibilityState !== "hidden") {
        void refreshMessagingNow(currentSnapshot.userPhone);
      }
    }, desiredInterval);
  }

  if (activitySubscribers > 0) {
    if (!activityTimer) {
      activityTimer = setInterval(() => {
        if (document.visibilityState !== "hidden") {
          void pollActivitiesOnce();
        }
      }, ACTIVITY_POLL_MS);
    }
  } else if (activityTimer) {
    clearInterval(activityTimer);
    activityTimer = null;
  }
}

// --- Optimistic mutations ---

export function addOptimisticMessage(msg: MessagingMessage): void {
  if (!currentPhoneKey) return;
  currentSnapshot = {
    ...currentSnapshot,
    messages: [...currentSnapshot.messages, { ...msg, optimistic: true }],
    loaded: true,
  };
  emit();
}

export function reconcileOptimisticMessage(
  tempId: string,
  confirmed: MessagingMessage
): void {
  if (!currentPhoneKey) return;
  lastEtag = null;
  let replaced = false;
  const nextMessages = currentSnapshot.messages
    .filter((m) => !(m.id === confirmed.id && m.id !== tempId))
    .map((m) => {
      if (m.id === tempId) {
        replaced = true;
        return confirmed;
      }
      return m;
    });
  if (!replaced) {
    nextMessages.push(confirmed);
  }
  currentSnapshot = {
    ...currentSnapshot,
    messages: nextMessages,
    loaded: true,
    lastSyncedAt: Date.now(),
  };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function removeOptimisticMessage(tempId: string): void {
  if (!currentPhoneKey) return;
  const next = currentSnapshot.messages.filter((m) => m.id !== tempId);
  if (next.length === currentSnapshot.messages.length) return;
  currentSnapshot = { ...currentSnapshot, messages: next };
  emit();
}

export function applyEditedMessage(updated: MessagingMessage): void {
  if (!currentPhoneKey) return;
  lastEtag = null;
  currentSnapshot = {
    ...currentSnapshot,
    messages: currentSnapshot.messages.map((m) =>
      m.id === updated.id ? updated : m
    ),
  };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function applyPinnedMessages(
  ids: string[],
  pinned: boolean,
  pinnedAt?: string
): void {
  if (!currentPhoneKey || ids.length === 0) return;
  lastEtag = null;
  const set = new Set(ids);
  currentSnapshot = {
    ...currentSnapshot,
    messages: currentSnapshot.messages.map((m) =>
      set.has(m.id) ? { ...m, pinned, pinnedAt: pinned ? pinnedAt : undefined } : m
    ),
  };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function applyDeletedMessages(ids: string[]): void {
  if (!currentPhoneKey || ids.length === 0) return;
  lastEtag = null;
  const set = new Set(ids);
  currentSnapshot = {
    ...currentSnapshot,
    messages: currentSnapshot.messages.filter((m) => !set.has(m.id)),
  };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function applyDeletedThread(peerPhone: string): void {
  if (!currentPhoneKey || !peerPhone) return;
  lastEtag = null;
  currentSnapshot = {
    ...currentSnapshot,
    messages: currentSnapshot.messages.filter(
      (m) =>
        !(
          phonesMatchClient(m.fromPhone, peerPhone) ||
          phonesMatchClient(m.toPhone, peerPhone)
        )
    ),
  };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function applyAliasChange(
  ownerPhone: string,
  contactPhone: string,
  customName: string | null
): void {
  if (!currentPhoneKey) return;
  lastEtag = null;
  const filtered = currentSnapshot.aliases.filter(
    (a) => !phonesMatchClient(a.contactPhone, contactPhone)
  );
  const nextAliases =
    customName !== null
      ? [...filtered, { ownerPhone, contactPhone, customName }]
      : filtered;
  currentSnapshot = { ...currentSnapshot, aliases: nextAliases };
  schedulePersistSnapshot(currentSnapshot);
  emit();
}

export function markConversationReadSmart(
  ownerPhone: string,
  peerPhone: string,
  options?: { force?: boolean }
): void {
  if (!ownerPhone || !peerPhone) return;
  const peerDigits = phoneKey(peerPhone);
  if (!peerDigits) return;

  if (!options?.force && phoneKey(ownerPhone) === currentPhoneKey) {
    const cursor = currentSnapshot.readCursors.find((c) =>
      phonesMatchClient(c.peerPhone, peerPhone)
    );
    const hasUnread = currentSnapshot.messages.some(
      (m) =>
        phonesMatchClient(m.fromPhone, peerPhone) &&
        !phonesMatchClient(m.fromPhone, ownerPhone) &&
        (!cursor || m.createdAt > cursor.lastReadAt)
    );
    if (!hasUnread) {
      return;
    }
  }

  const nowMs = Date.now();
  const lastSent = readInFlightByPeer.get(peerDigits) ?? 0;
  if (!options?.force && nowMs - lastSent < 800) {
    return;
  }
  readInFlightByPeer.set(peerDigits, nowMs);

  const nowIso = new Date(nowMs).toISOString();
  if (phoneKey(ownerPhone) === currentPhoneKey) {
    lastEtag = null;
    const filtered = currentSnapshot.readCursors.filter(
      (c) => !phonesMatchClient(c.peerPhone, peerPhone)
    );
    currentSnapshot = {
      ...currentSnapshot,
      readCursors: [...filtered, { ownerPhone, peerPhone, lastReadAt: nowIso }],
    };
    schedulePersistSnapshot(currentSnapshot);
    emit();
  }

  fetch("/api/messaging/read", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ownerPhone, peerPhone }),
  }).catch(() => {});
}

// --- React Hooks ---

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): MessagingSnapshot {
  return currentSnapshot;
}

function getServerSnapshot(): MessagingSnapshot {
  return EMPTY_SNAPSHOT;
}

export function useMessagingSync(
  userPhone: string | null | undefined,
  options?: {
    highPriority?: boolean;
    pollActivities?: boolean;
    avatarCacheScope?: string | null;
  }
): MessagingSnapshot {
  const highPriority = Boolean(options?.highPriority);
  const pollActivities = Boolean(options?.pollActivities);
  const avatarCacheScope = options?.avatarCacheScope ?? null;
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  useEffect(() => {
    if (avatarCacheScope) {
      warmAvatarScope = avatarCacheScope;
    }
    const cleanPhone = (userPhone ?? "").trim();
    if (!cleanPhone) return;

    ensurePhoneActive(cleanPhone);
    totalSubscribers += 1;
    if (highPriority) highPrioritySubscribers += 1;
    if (pollActivities) activitySubscribers += 1;
    syncPollingTimers();

    // Immediately revalidate if stale (>1.2s) or not yet synced in this session
    if (Date.now() - currentSnapshot.lastSyncedAt > 1200) {
      void refreshMessagingNow(cleanPhone);
    }
    if (pollActivities) {
      void pollActivitiesOnce();
    }

    return () => {
      totalSubscribers = Math.max(0, totalSubscribers - 1);
      if (highPriority) {
        highPrioritySubscribers = Math.max(0, highPrioritySubscribers - 1);
      }
      if (pollActivities) {
        activitySubscribers = Math.max(0, activitySubscribers - 1);
      }
      syncPollingTimers();
    };
  }, [userPhone, highPriority, pollActivities, avatarCacheScope]);

  const cleanPhone = (userPhone ?? "").trim();
  if (!cleanPhone || phoneKey(cleanPhone) !== phoneKey(snapshot.userPhone)) {
    return EMPTY_SNAPSHOT;
  }
  return snapshot;
}

// --- Singleton Presence Heartbeat ---

let presencePhone = "";
let presenceRole: "manager" | "client" = "manager";
let presenceRefs = 0;
let presenceTimer: ReturnType<typeof setInterval> | null = null;
let lastPresenceSentAt = 0;
let presenceListenersInstalled = false;

function sendPresence(offline = false): void {
  if (!presencePhone) return;
  const now = Date.now();
  if (!offline && now - lastPresenceSentAt < 8_000) return;
  lastPresenceSentAt = offline ? 0 : now;
  fetch("/api/messaging/accounts", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      phone: presencePhone,
      role: presenceRole,
      offline,
    }),
    keepalive: offline,
  }).catch(() => {});
}

export function usePresenceHeartbeat(
  phone: string | null | undefined,
  role: "manager" | "client"
): void {
  useEffect(() => {
    const clean = (phone ?? "").trim();
    if (!clean) return;

    const changed =
      phoneKey(clean) !== phoneKey(presencePhone) || presenceRole !== role;
    presencePhone = clean;
    presenceRole = role;
    presenceRefs += 1;

    if (changed) {
      lastPresenceSentAt = 0;
    }

    sendPresence(false);

    if (!presenceTimer) {
      presenceTimer = setInterval(() => {
        if (document.visibilityState !== "hidden") {
          sendPresence(false);
        }
      }, PRESENCE_INTERVAL_MS);
    }

    if (!presenceListenersInstalled && typeof window !== "undefined") {
      presenceListenersInstalled = true;
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && presenceRefs > 0) {
          sendPresence(false);
        }
      });
      window.addEventListener("beforeunload", () => {
        if (presenceRefs > 0) sendPresence(true);
      });
    }

    return () => {
      presenceRefs = Math.max(0, presenceRefs - 1);
      if (presenceRefs === 0 && presenceTimer) {
        clearInterval(presenceTimer);
        presenceTimer = null;
      }
    };
  }, [phone, role]);
}
