"use client";

export interface CachedClientAccount {
  id: string;
  role: "manager" | "client";
  name: string;
  username?: string;
  email?: string;
  phone: string;
  phoneVerified?: boolean;
  hasPassword?: boolean;
  avatarUrl?: string;
  lastSeenAt?: string;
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

export const CLIENT_ACCOUNT_STORAGE_KEY = "okclient_client_app_account_v1";
export const CLIENT_ACCOUNT_UPDATED_EVENT = "okclient-client-account-updated";

const ACCOUNT_CACHE_PREFIX = "okclient_chat_avatar_v1:";
const MAX_CACHED_IMAGES = 16;
const MAX_DATA_URL_LENGTH = 140_000;
const TARGET_IMAGE_SIZE = 256;

let clientHydrated = false;
let activeScope: string | null = null;
let activeAccountMemory: CachedClientAccount | null = null;
let activeAvatarResolvedMemory = false;
let lastLocalAvatarMutationAt = 0;

const memoryImages = new Map<string, string>();
const transientImages = new Map<string, string>();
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

export function getClientAccountScope(
  account?: Pick<CachedClientAccount, "id" | "phone"> | null
): string {
  if (!account) return "";
  const id = typeof account.id === "string" ? account.id.trim() : "";
  if (id) return id;
  const digits = typeof account.phone === "string" ? account.phone.replace(/\D/g, "") : "";
  return digits ? `phone_${digits}` : "";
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

export function clearClientAvatarCache(scope?: string): void {
  activeScope = null;
  activeAccountMemory = null;
  activeAvatarResolvedMemory = false;
  memoryImages.clear();
  transientImages.clear();
  loadedUrls.clear();
  preloadedImgRefs.clear();
  inflightWarms.clear();
  hydratedScopes.clear();

  if (isBrowser()) {
    try {
      window.localStorage.removeItem(CLIENT_ACCOUNT_STORAGE_KEY);
      if (scope) {
        window.localStorage.removeItem(`${ACCOUNT_CACHE_PREFIX}${scope}`);
      }
      removeOtherAccountStores();
    } catch {
      // ignore
    }
  }
  notifyListeners();
}

export function getInitialClientAccount(): CachedClientAccount | null {
  if (!clientHydrated) return null;
  return activeAccountMemory;
}

export function getCachedSelfAvatarUrl(scopeOverride?: string | null): string | undefined {
  const scope = normalizeScope(scopeOverride);
  if (!scope) return undefined;
  if (activeAccountMemory && getClientAccountScope(activeAccountMemory) === scope) {
    if (activeAccountMemory.avatarUrl) return activeAccountMemory.avatarUrl;
  }
  const store = readAccountStore(scope);
  return store?.selfAvatarUrl;
}

export function hydrateClientAccountFromStorage(): CachedClientAccount | null {
  if (!isBrowser()) return null;

  if (activeAccountMemory) {
    const scope = getClientAccountScope(activeAccountMemory);
    if (scope && !hydratedScopes.has(scope)) {
      loadScopeIntoMemory(scope);
    }
    if (scope) activeScope = scope;
    return activeAccountMemory;
  }

  try {
    const raw = window.localStorage.getItem(CLIENT_ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedClientAccount>;
    if (!parsed || !parsed.phone || !parsed.name) return null;

    const baseAccount: CachedClientAccount = {
      id: typeof parsed.id === "string" && parsed.id ? parsed.id : `client-${parsed.phone.replace(/\D/g, "")}`,
      role: parsed.role === "manager" ? "manager" : "client",
      name: parsed.name,
      username: typeof parsed.username === "string" ? parsed.username : undefined,
      email: typeof parsed.email === "string" ? parsed.email : undefined,
      phone: parsed.phone,
      phoneVerified:
        typeof parsed.phoneVerified === "boolean"
          ? parsed.phoneVerified
          : undefined,
      hasPassword:
        typeof parsed.hasPassword === "boolean"
          ? parsed.hasPassword
          : undefined,
      avatarUrl: normalizeUrl(parsed.avatarUrl) || undefined,
      lastSeenAt: parsed.lastSeenAt,
    };

    const scope = getClientAccountScope(baseAccount);
    const store = scope ? loadScopeIntoMemory(scope) : null;
    const mergedAvatarUrl =
      baseAccount.avatarUrl || normalizeUrl(store?.selfAvatarUrl) || undefined;

    const merged: CachedClientAccount = {
      ...baseAccount,
      avatarUrl: mergedAvatarUrl,
    };

    activeScope = scope || null;
    activeAccountMemory = merged;
    activeAvatarResolvedMemory = Boolean(
      mergedAvatarUrl || store?.selfAvatarResolved
    );
    return merged;
  } catch {
    return null;
  }
}

export function syncClientAccountScope(
  account: CachedClientAccount | null
): void {
  if (!account) return;
  const scope = getClientAccountScope(account);
  if (!scope) return;

  if (activeScope && activeScope !== scope) {
    // Account changed -> purge previous account cache for privacy
    memoryImages.clear();
    loadedUrls.clear();
    preloadedImgRefs.clear();
    inflightWarms.clear();
    hydratedScopes.clear();
    removeOtherAccountStores(scope);
  }

  activeScope = scope;
  activeAccountMemory = account;
  if (!hydratedScopes.has(scope)) {
    loadScopeIntoMemory(scope);
  }
  if (account.avatarUrl) {
    void warmAvatarUrl(account.avatarUrl, scope);
  }
}

export function saveClientAccountCache(
  account: CachedClientAccount,
  options?: { avatarResolved?: boolean; dispatchEvent?: boolean }
): CachedClientAccount {
  const scope = getClientAccountScope(account);

  // Privacy guard: if switching from a different account, wipe previous account's cache
  if (activeScope && scope && activeScope !== scope) {
    memoryImages.clear();
    loadedUrls.clear();
    preloadedImgRefs.clear();
    inflightWarms.clear();
    hydratedScopes.clear();
    removeOtherAccountStores(scope);
  } else if (isBrowser() && scope) {
    try {
      const rawPrev = window.localStorage.getItem(CLIENT_ACCOUNT_STORAGE_KEY);
      if (rawPrev) {
        const prev = JSON.parse(rawPrev) as Partial<CachedClientAccount>;
        const prevScope = prev
          ? getClientAccountScope({
              id: typeof prev.id === "string" ? prev.id : "",
              phone: typeof prev.phone === "string" ? prev.phone : "",
            })
          : "";
        if (prevScope && prevScope !== scope) {
          removeOtherAccountStores(scope);
        }
      }
    } catch {
      // ignore
    }
  }

  const existingStore = scope
    ? loadScopeIntoMemory(scope) ?? {
        accountKey: scope,
        selfAvatarUrl: undefined,
        selfAvatarResolved: false,
        images: {},
        updatedAt: Date.now(),
      }
    : null;

  const cleanUrl = normalizeUrl(account.avatarUrl) || undefined;
  const resolved =
    options?.avatarResolved !== undefined
      ? options.avatarResolved
      : Boolean(cleanUrl || existingStore?.selfAvatarResolved);

  const effectiveUrl =
    options?.avatarResolved === true
      ? cleanUrl
      : cleanUrl ?? existingStore?.selfAvatarUrl;

  const persistedAccount: CachedClientAccount = {
    ...account,
    avatarUrl: effectiveUrl,
  };

  activeScope = scope || null;
  activeAccountMemory = persistedAccount;
  activeAvatarResolvedMemory = resolved;

  if (scope && existingStore) {
    // Promote any transient uploaded image into this account's cache
    if (effectiveUrl && transientImages.has(effectiveUrl)) {
      const dataUrl = transientImages.get(effectiveUrl)!;
      transientImages.delete(effectiveUrl);
      const k = cacheKey(scope, effectiveUrl);
      memoryImages.set(k, dataUrl);
      loadedUrls.add(k);
      keepDecodedInMemory(k, dataUrl);
      existingStore.images[effectiveUrl] = {
        dataUrl,
        updatedAt: Date.now(),
      };
    }

    if (
      options?.avatarResolved === true &&
      !effectiveUrl &&
      existingStore.selfAvatarUrl
    ) {
      const oldUrl = existingStore.selfAvatarUrl;
      delete existingStore.images[oldUrl];
      const oldKey = cacheKey(scope, oldUrl);
      memoryImages.delete(oldKey);
      loadedUrls.delete(oldKey);
      preloadedImgRefs.delete(oldKey);
    }

    existingStore.selfAvatarUrl = effectiveUrl;
    existingStore.selfAvatarResolved = resolved;

    if (isBrowser()) {
      writeAccountStore(existingStore);
      removeOtherAccountStores(scope);
    }
  }

  if (isBrowser()) {
    try {
      window.localStorage.setItem(
        CLIENT_ACCOUNT_STORAGE_KEY,
        JSON.stringify(persistedAccount)
      );
    } catch {
      // ignore
    }

    if (options?.dispatchEvent !== false) {
      window.dispatchEvent(
        new CustomEvent<CachedClientAccount>(CLIENT_ACCOUNT_UPDATED_EVENT, {
          detail: persistedAccount,
        })
      );
    }
  }

  if (effectiveUrl && scope) {
    void warmAvatarUrl(effectiveUrl, scope);
  }

  notifyListeners();
  return persistedAccount;
}

function storeImageDataUrl(scope: string, url: string, dataUrl: string): void {
  if (!url || !dataUrl.startsWith("data:image/")) return;
  if (dataUrl.length > MAX_DATA_URL_LENGTH) return;

  if (!scope) {
    transientImages.set(url, dataUrl);
    loadedUrls.add(url);
    keepDecodedInMemory(url, dataUrl);
    notifyListeners();
    return;
  }

  const k = cacheKey(scope, url);
  memoryImages.set(k, dataUrl);
  loadedUrls.add(k);
  keepDecodedInMemory(k, dataUrl);

  const store = readAccountStore(scope) ?? {
    accountKey: scope,
    selfAvatarUrl:
      activeAccountMemory && getClientAccountScope(activeAccountMemory) === scope
        ? activeAccountMemory.avatarUrl
        : undefined,
    selfAvatarResolved: activeAvatarResolvedMemory,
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

  const transient = transientImages.get(cleanUrl);
  if (transient) return transient;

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
  if (transientImages.has(cleanUrl)) return true;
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
  if (!isBrowser() || !cleanUrl) return null;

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
