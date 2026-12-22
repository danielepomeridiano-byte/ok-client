"use client";

export interface CachedManagerProfile {
  id: string;
  email: string;
  username?: string;
  name: string;
  phone: string;
  phoneVerified?: boolean;
  avatarUrl?: string;
  avatarResolved: boolean;
  updatedAt: number;
}

interface PersistedImageEntry {
  dataUrl: string;
  updatedAt: number;
}

interface PersistedAccountAvatarStore {
  accountKey: string;
  selfAvatarUrl?: string;
  selfAvatarResolved: boolean;
  images: Record<string, PersistedImageEntry>;
  updatedAt: number;
}

const ACTIVE_PROFILE_KEY = "okclient_manager_active_profile_v1";
const ACCOUNT_CACHE_PREFIX = "okclient_manager_avatar_v1:";
const MAX_CACHED_IMAGES = 16;
const MAX_DATA_URL_LENGTH = 140_000;
const TARGET_IMAGE_SIZE = 256;

let clientHydrated = false;
let activeScope: string | null = null;
let activeProfileMemory: CachedManagerProfile | null = null;
let lastLocalAvatarMutationAt = 0;

const memoryImages = new Map<string, string>();
const loadedUrls = new Set<string>();
const preloadedImgRefs = new Map<string, HTMLImageElement>();
const inflightWarms = new Map<string, Promise<string | null>>();
const hydratedScopes = new Set<string>();
const listeners = new Set<() => void>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function normalizeUrl(url?: string | null): string {
  return typeof url === "string" ? url.trim() : "";
}

function normalizeScope(scope?: string | null): string {
  const clean = typeof scope === "string" ? scope.trim() : "";
  return clean || activeScope || "";
}

function cacheKey(scope: string, url: string): string {
  return `${scope}::${url}`;
}

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore
    }
  });
}

export function subscribeAvatarCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isClientHydrated(): boolean {
  return clientHydrated;
}

export function markClientHydrated(): void {
  clientHydrated = true;
}

export function getActiveAvatarScope(): string | null {
  return activeScope;
}

export function markLocalAvatarMutation(): void {
  lastLocalAvatarMutationAt = Date.now();
}

export function isRecentLocalAvatarMutation(windowMs = 3000): boolean {
  return Date.now() - lastLocalAvatarMutationAt < windowMs;
}

function readAccountStore(scope: string): PersistedAccountAvatarStore | null {
  if (!isBrowser() || !scope) return null;
  try {
    const raw = window.localStorage.getItem(`${ACCOUNT_CACHE_PREFIX}${scope}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAccountAvatarStore>;
    if (!parsed || parsed.accountKey !== scope) return null;
    return {
      accountKey: scope,
      selfAvatarUrl: normalizeUrl(parsed.selfAvatarUrl) || undefined,
      selfAvatarResolved: Boolean(parsed.selfAvatarResolved),
      images:
        parsed.images && typeof parsed.images === "object" ? parsed.images : {},
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function pruneImages(
  images: Record<string, PersistedImageEntry>,
  pinnedUrl?: string,
  maxCount = MAX_CACHED_IMAGES
): Record<string, PersistedImageEntry> {
  const entries = Object.entries(images).filter(
    ([url, entry]) =>
      Boolean(url) &&
      typeof entry?.dataUrl === "string" &&
      entry.dataUrl.startsWith("data:image/") &&
      entry.dataUrl.length <= MAX_DATA_URL_LENGTH
  );

  if (entries.length <= maxCount) {
    return Object.fromEntries(entries);
  }

  entries.sort((a, b) => {
    if (pinnedUrl && a[0] === pinnedUrl) return -1;
    if (pinnedUrl && b[0] === pinnedUrl) return 1;
    return (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0);
  });

  return Object.fromEntries(entries.slice(0, maxCount));
}

function writeAccountStore(store: PersistedAccountAvatarStore): void {
  if (!isBrowser() || !store.accountKey) return;
  const key = `${ACCOUNT_CACHE_PREFIX}${store.accountKey}`;
  const pruned: PersistedAccountAvatarStore = {
    ...store,
    images: pruneImages(store.images, store.selfAvatarUrl, MAX_CACHED_IMAGES),
    updatedAt: Date.now(),
  };

  try {
    window.localStorage.setItem(key, JSON.stringify(pruned));
  } catch {
    // QuotaExceededError fallback: keep only self avatar
    try {
      const minimalImages: Record<string, PersistedImageEntry> = {};
      if (pruned.selfAvatarUrl && pruned.images[pruned.selfAvatarUrl]) {
        minimalImages[pruned.selfAvatarUrl] = pruned.images[pruned.selfAvatarUrl];
      }
      window.localStorage.setItem(
        key,
        JSON.stringify({
          ...pruned,
          images: minimalImages,
        })
      );
    } catch {
      // ignore storage quota errors; in-memory cache still works
    }
  }
}

function keepDecodedInMemory(key: string, src: string): void {
  if (!isBrowser() || !src) return;
  if (preloadedImgRefs.has(key)) return;
  try {
    const img = new window.Image();
    img.decoding = "async";
    img.src = src;
    preloadedImgRefs.set(key, img);
  } catch {
    // ignore
  }
}

function loadScopeIntoMemory(scope: string): PersistedAccountAvatarStore | null {
  if (!isBrowser() || !scope) return null;
  const store = readAccountStore(scope);
  hydratedScopes.add(scope);
  if (!store) return null;

  for (const [url, entry] of Object.entries(store.images)) {
    if (entry?.dataUrl && entry.dataUrl.startsWith("data:image/")) {
      const k = cacheKey(scope, url);
      memoryImages.set(k, entry.dataUrl);
      loadedUrls.add(k);
      keepDecodedInMemory(k, entry.dataUrl);
    }
  }
  return store;
}

function removeOtherAccountStores(keepScope?: string): void {
  if (!isBrowser()) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(ACCOUNT_CACHE_PREFIX)) continue;
      if (keepScope && k === `${ACCOUNT_CACHE_PREFIX}${keepScope}`) continue;
      toRemove.push(k);
    }
    for (const k of toRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

export function clearManagerAvatarCache(userId?: string): void {
  activeScope = null;
  activeProfileMemory = null;
  memoryImages.clear();
  loadedUrls.clear();
  preloadedImgRefs.clear();
  inflightWarms.clear();
  hydratedScopes.clear();

  if (isBrowser()) {
    try {
      window.localStorage.removeItem(ACTIVE_PROFILE_KEY);
      if (userId) {
        window.localStorage.removeItem(`${ACCOUNT_CACHE_PREFIX}${userId}`);
      }
      removeOtherAccountStores();
    } catch {
      // ignore
    }
  }
  notifyListeners();
}

export function getInitialManagerProfile(
  expectedUserId?: string
): CachedManagerProfile | null {
  if (!clientHydrated || !activeProfileMemory) return null;
  if (expectedUserId && activeProfileMemory.id !== expectedUserId) {
    return null;
  }
  return activeProfileMemory;
}

export function hydrateManagerProfileFromStorage(
  expectedUserId?: string
): CachedManagerProfile | null {
  if (!isBrowser()) return null;

  if (activeProfileMemory) {
    if (expectedUserId && activeProfileMemory.id !== expectedUserId) {
      clearManagerAvatarCache();
      return null;
    }
    if (!hydratedScopes.has(activeProfileMemory.id)) {
      loadScopeIntoMemory(activeProfileMemory.id);
    }
    activeScope = activeProfileMemory.id;
    return activeProfileMemory;
  }

  try {
    const raw = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedManagerProfile>;
    if (!parsed || typeof parsed.id !== "string" || !parsed.id.trim()) {
      return null;
    }
    if (expectedUserId && parsed.id !== expectedUserId) {
      clearManagerAvatarCache();
      return null;
    }

    const store = loadScopeIntoMemory(parsed.id);
    const resolvedAvatarUrl =
      normalizeUrl(parsed.avatarUrl) ||
      normalizeUrl(store?.selfAvatarUrl) ||
      undefined;
    const resolvedFlag = Boolean(
      parsed.avatarResolved || store?.selfAvatarResolved || resolvedAvatarUrl
    );

    const profile: CachedManagerProfile = {
      id: parsed.id,
      email: typeof parsed.email === "string" ? parsed.email : "",
      username: typeof parsed.username === "string" ? parsed.username : undefined,
      name: typeof parsed.name === "string" ? parsed.name : "Account",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      phoneVerified:
        typeof parsed.phoneVerified === "boolean"
          ? parsed.phoneVerified
          : undefined,
      avatarUrl: resolvedAvatarUrl,
      avatarResolved: resolvedFlag,
      updatedAt:
        typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
    };

    activeScope = profile.id;
    activeProfileMemory = profile;
    return profile;
  } catch {
    return null;
  }
}

export function saveManagerProfileCache(input: {
  id: string;
  email: string;
  username?: string;
  name: string;
  phone: string;
  phoneVerified?: boolean;
  avatarUrl?: string;
  avatarResolved?: boolean;
}): CachedManagerProfile {
  const id = input.id.trim();

  // Privacy guard: if switching from a different account, wipe previous account's cache
  if (activeScope && activeScope !== id) {
    clearManagerAvatarCache();
  } else if (isBrowser()) {
    try {
      const raw = window.localStorage.getItem(ACTIVE_PROFILE_KEY);
      if (raw) {
        const prev = JSON.parse(raw) as Partial<CachedManagerProfile>;
        if (prev?.id && prev.id !== id) {
          clearManagerAvatarCache();
        }
      }
    } catch {
      // ignore
    }
  }

  const existingStore = loadScopeIntoMemory(id) ?? {
    accountKey: id,
    selfAvatarUrl: undefined,
    selfAvatarResolved: false,
    images: {},
    updatedAt: Date.now(),
  };

  const incomingUrl = normalizeUrl(input.avatarUrl) || undefined;
  const resolved =
    input.avatarResolved !== undefined
      ? input.avatarResolved
      : Boolean(incomingUrl || existingStore.selfAvatarResolved);

  const effectiveUrl =
    input.avatarResolved === true
      ? incomingUrl
      : incomingUrl ?? existingStore.selfAvatarUrl;

  const profile: CachedManagerProfile = {
    id,
    email: input.email,
    username: input.username ?? activeProfileMemory?.username,
    name: input.name,
    phone: input.phone,
    phoneVerified:
      input.phoneVerified !== undefined
        ? input.phoneVerified
        : activeProfileMemory?.phoneVerified,
    avatarUrl: effectiveUrl,
    avatarResolved: resolved,
    updatedAt: Date.now(),
  };

  activeScope = id;
  activeProfileMemory = profile;

  const nextStore: PersistedAccountAvatarStore = {
    ...existingStore,
    selfAvatarUrl: effectiveUrl,
    selfAvatarResolved: resolved,
    updatedAt: Date.now(),
  };

  // If avatar was explicitly removed, clear previous self image data from cache
  if (
    input.avatarResolved === true &&
    !effectiveUrl &&
    existingStore.selfAvatarUrl
  ) {
    const oldUrl = existingStore.selfAvatarUrl;
    delete nextStore.images[oldUrl];
    const oldKey = cacheKey(id, oldUrl);
    memoryImages.delete(oldKey);
    loadedUrls.delete(oldKey);
    preloadedImgRefs.delete(oldKey);
  }

  if (isBrowser()) {
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
    writeAccountStore(nextStore);
    removeOtherAccountStores(id);
  }

  if (effectiveUrl) {
    void warmAvatarUrl(effectiveUrl, id);
  }

  notifyListeners();
  return profile;
}

export function setManagerAvatarResolved(
  userId: string,
  avatarUrl: string | undefined
): void {
  const id = userId.trim();
  if (!id) return;
  const cleanUrl = normalizeUrl(avatarUrl) || undefined;

  if (activeProfileMemory && activeProfileMemory.id === id) {
    saveManagerProfileCache({
      ...activeProfileMemory,
      avatarUrl: cleanUrl,
      avatarResolved: true,
    });
    return;
  }

  const existing = hydrateManagerProfileFromStorage(id);
  if (existing) {
    saveManagerProfileCache({
      ...existing,
      avatarUrl: cleanUrl,
      avatarResolved: true,
    });
    return;
  }

  const store = loadScopeIntoMemory(id) ?? {
    accountKey: id,
    selfAvatarUrl: undefined,
    selfAvatarResolved: true,
    images: {},
    updatedAt: Date.now(),
  };

  if (!cleanUrl && store.selfAvatarUrl) {
    const oldKey = cacheKey(id, store.selfAvatarUrl);
    delete store.images[store.selfAvatarUrl];
    memoryImages.delete(oldKey);
    loadedUrls.delete(oldKey);
    preloadedImgRefs.delete(oldKey);
  }

  store.selfAvatarUrl = cleanUrl;
  store.selfAvatarResolved = true;
  writeAccountStore(store);

  if (cleanUrl) {
    void warmAvatarUrl(cleanUrl, id);
  }
  notifyListeners();
}

function storeImageDataUrl(scope: string, url: string, dataUrl: string): void {
  if (!scope || !url || !dataUrl.startsWith("data:image/")) return;
  if (dataUrl.length > MAX_DATA_URL_LENGTH) return;

  const k = cacheKey(scope, url);
  memoryImages.set(k, dataUrl);
  loadedUrls.add(k);
  keepDecodedInMemory(k, dataUrl);

  const store = readAccountStore(scope) ?? {
    accountKey: scope,
    selfAvatarUrl:
      activeProfileMemory?.id === scope
        ? activeProfileMemory.avatarUrl
        : undefined,
    selfAvatarResolved:
      activeProfileMemory?.id === scope
        ? activeProfileMemory.avatarResolved
        : false,
    images: {},
    updatedAt: Date.now(),
  };

  store.images[url] = {
    dataUrl,
    updatedAt: Date.now(),
  };
  writeAccountStore(store);
  notifyListeners();
}

export function getCachedAvatarDataUrl(
  url?: string | null,
  scopeOverride?: string | null
): string | null {
  const cleanUrl = normalizeUrl(url);
  if (!cleanUrl) return null;
  if (cleanUrl.startsWith("data:") || cleanUrl.startsWith("blob:")) {
    return cleanUrl;
  }

  const scope = normalizeScope(scopeOverride);
  if (!scope) return null;

  const k = cacheKey(scope, cleanUrl);
  const mem = memoryImages.get(k);
  if (mem) return mem;

  if (isBrowser() && !hydratedScopes.has(scope)) {
    loadScopeIntoMemory(scope);
    return memoryImages.get(k) ?? null;
  }

  return null;
}

export function getInitialCachedAvatarDataUrl(
  url?: string | null,
  scopeOverride?: string | null
): string | null {
  if (!clientHydrated) return null;
  return getCachedAvatarDataUrl(url, scopeOverride);
}

export function isAvatarUrlReady(
  url?: string | null,
  scopeOverride?: string | null
): boolean {
  const cleanUrl = normalizeUrl(url);
  if (!cleanUrl) return false;
  if (cleanUrl.startsWith("data:") || cleanUrl.startsWith("blob:")) {
    return true;
  }
  const scope = normalizeScope(scopeOverride);
  if (!scope) return loadedUrls.has(cleanUrl);
  const k = cacheKey(scope, cleanUrl);
  return memoryImages.has(k) || loadedUrls.has(k) || loadedUrls.has(cleanUrl);
}

export function markAvatarUrlLoaded(
  url?: string | null,
  scopeOverride?: string | null
): void {
  const cleanUrl = normalizeUrl(url);
  if (!cleanUrl) return;
  const scope = normalizeScope(scopeOverride);
  if (scope) {
    const k = cacheKey(scope, cleanUrl);
    loadedUrls.add(k);
    keepDecodedInMemory(k, memoryImages.get(k) ?? cleanUrl);
  }
  loadedUrls.add(cleanUrl);
}

function encodeImageToCompactDataUrl(img: HTMLImageElement): string | null {
  if (!isBrowser()) return null;
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return null;

  const scale = Math.min(1, TARGET_IMAGE_SIZE / Math.max(naturalW, naturalH));
  const w = Math.max(1, Math.round(naturalW * scale));
  const h = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);

  try {
    // Prefer WebP to preserve alpha transparency (e.g. PNG logos) with small size
    const webp = canvas.toDataURL("image/webp", 0.85);
    if (webp.startsWith("data:image/webp") && webp.length <= MAX_DATA_URL_LENGTH) {
      return webp;
    }
    const png = canvas.toDataURL("image/png");
    if (png.startsWith("data:image/png") && png.length <= 95_000) {
      return png;
    }
    const jpeg = canvas.toDataURL("image/jpeg", 0.84);
    if (jpeg.startsWith("data:image/jpeg") && jpeg.length <= MAX_DATA_URL_LENGTH) {
      return jpeg;
    }
  } catch {
    return null;
  }
  return null;
}

function blobToCompactDataUrl(blob: Blob): Promise<string | null> {
  if (!isBrowser()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const objUrl = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      const dataUrl = encodeImageToCompactDataUrl(img);
      URL.revokeObjectURL(objUrl);
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(null);
    };
    img.src = objUrl;
  });
}

export async function cacheAvatarFile(
  scopeOverride: string | null | undefined,
  url: string,
  file: File
): Promise<string | null> {
  const cleanUrl = normalizeUrl(url);
  const scope = normalizeScope(scopeOverride);
  if (!isBrowser() || !cleanUrl || !scope) return null;

  const dataUrl = await blobToCompactDataUrl(file);
  if (dataUrl) {
    storeImageDataUrl(scope, cleanUrl, dataUrl);
    return dataUrl;
  }
  return null;
}

export function warmAvatarUrl(
  url?: string | null,
  scopeOverride?: string | null
): Promise<string | null> {
  const cleanUrl = normalizeUrl(url);
  const scope = normalizeScope(scopeOverride);
  if (!isBrowser() || !cleanUrl || !scope) {
    return Promise.resolve(null);
  }
  if (cleanUrl.startsWith("data:") || cleanUrl.startsWith("blob:")) {
    return Promise.resolve(cleanUrl);
  }

  const existing = getCachedAvatarDataUrl(cleanUrl, scope);
  if (existing) {
    return Promise.resolve(existing);
  }

  const k = cacheKey(scope, cleanUrl);
  const inflight = inflightWarms.get(k);
  if (inflight) return inflight;

  const isSameOrigin =
    cleanUrl.startsWith("/") || cleanUrl.startsWith(window.location.origin);

  const task = (async () => {
    try {
      if (isSameOrigin) {
        const res = await fetch(cleanUrl, {
          credentials: "same-origin",
          cache: "force-cache",
        });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (!blob.type.startsWith("image/")) return null;
        const dataUrl = await blobToCompactDataUrl(blob);
        if (dataUrl && (activeScope === scope || !activeScope)) {
          storeImageDataUrl(scope, cleanUrl, dataUrl);
          return dataUrl;
        }
        return null;
      }

      // Cross-origin best effort: preload decoded image without breaking on CORS
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          loadedUrls.add(k);
          loadedUrls.add(cleanUrl);
          preloadedImgRefs.set(k, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = cleanUrl;
      });
      return null;
    } catch {
      return null;
    } finally {
      inflightWarms.delete(k);
    }
  })();

  inflightWarms.set(k, task);
  return task;
}
