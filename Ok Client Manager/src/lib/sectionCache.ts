"use client";

import type { SocialPost } from "@/lib/postTypes";

export interface CachedAuthUser {
  id: string;
  email?: string;
  username?: string;
  phone?: string;
  phoneVerified?: boolean;
  role?: "manager" | "client";
  user_metadata?: {
    full_name?: string;
    username?: string;
    role?: "manager" | "client";
    phone?: string;
    phone_verified?: boolean;
    avatar_url?: string;
  };
}

export interface CachedClientLite {
  id: string;
  name: string;
  contact_email?: string;
  phone?: string;
}

export interface CachedSecurityNotification {
  id: string;
  type: "account_blocked";
  recipientEmail: string;
  recipientPhone: string;
  blockedAccountId: string;
  blockedUsername: string;
  blockedEmail: string;
  blockedPhone?: string;
  blockedRole: "manager" | "client";
  blockedAt: string;
  lockedUntil: string;
  lockLevel: number;
  reason: string;
  deliveryChannel: "in_app_d1_and_email" | "in_app_d1_and_resend" | "in_app_d1_only";
  emailSent: boolean;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export interface CachedPostReviewNotification {
  id: string;
  type: "post_review";
  recipientUserId: string;
  recipientEmail: string;
  recipientPhone: string;
  clientId: string;
  clientName: string;
  postId: string;
  socialPostId?: string;
  postTitle: string;
  platform: string;
  reviewStatus: "approved" | "rejected" | "changes_requested";
  feedback?: string | null;
  read: boolean;
  readAt?: string;
  createdAt: string;
}

export type CachedManagerNotification =
  | CachedSecurityNotification
  | CachedPostReviewNotification;

let cachedAuthUser: CachedAuthUser | null = null;
let cachedAuthUserAt = 0;
let authUserInFlight: Promise<CachedAuthUser | null> | null = null;

let cachedClients: CachedClientLite[] | null = null;
let cachedClientsAt = 0;

let cachedPosts: SocialPost[] | null = null;
let cachedPostsAt = 0;
let postsInFlight: Promise<SocialPost[] | null> | null = null;

let cachedSecurityNotifications: CachedManagerNotification[] | null = null;
let cachedSecurityUnread = 0;
let cachedSecurityAt = 0;
let securityInFlight: Promise<{
  notifications: CachedManagerNotification[];
  unreadCount: number;
} | null> | null = null;

export function getCachedAuthUser(): CachedAuthUser | null {
  return cachedAuthUser;
}

export function setCachedAuthUser(user: CachedAuthUser | null): void {
  cachedAuthUser = user;
  cachedAuthUserAt = Date.now();
}

export async function fetchAuthUserCached(
  maxAgeMs = 30_000
): Promise<CachedAuthUser | null> {
  if (cachedAuthUser && Date.now() - cachedAuthUserAt < maxAgeMs) {
    return cachedAuthUser;
  }
  if (authUserInFlight) return authUserInFlight;
  authUserInFlight = fetch("/api/auth/me")
    .then((r) => (r.ok ? r.json() : null))
    .then((json: { user?: CachedAuthUser | null } | null) => {
      const user = json?.user ?? null;
      cachedAuthUser = user;
      cachedAuthUserAt = Date.now();
      return user;
    })
    .catch(() => cachedAuthUser)
    .finally(() => {
      authUserInFlight = null;
    });
  return authUserInFlight;
}

export function getCachedClients(): CachedClientLite[] | null {
  return cachedClients;
}

export function setCachedClients(clients: CachedClientLite[]): void {
  cachedClients = clients;
  cachedClientsAt = Date.now();
}

export function isClientsCacheFresh(maxAgeMs = 30_000): boolean {
  return cachedClients !== null && Date.now() - cachedClientsAt < maxAgeMs;
}

export function getCachedSocialPosts(): SocialPost[] | null {
  return cachedPosts;
}

export function setCachedSocialPosts(posts: SocialPost[]): void {
  cachedPosts = posts;
  cachedPostsAt = Date.now();
}

export async function fetchSocialPostsCached(
  force = false,
  maxAgeMs = 15_000
): Promise<SocialPost[] | null> {
  if (!force && cachedPosts && Date.now() - cachedPostsAt < maxAgeMs) {
    return cachedPosts;
  }
  if (postsInFlight) return postsInFlight;
  postsInFlight = fetch("/api/posts")
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { posts?: SocialPost[] } | null) => {
      if (Array.isArray(data?.posts)) {
        cachedPosts = data.posts;
        cachedPostsAt = Date.now();
        return data.posts;
      }
      return cachedPosts;
    })
    .catch(() => cachedPosts)
    .finally(() => {
      postsInFlight = null;
    });
  return postsInFlight;
}

export function getCachedSecurityState(): {
  notifications: CachedManagerNotification[] | null;
  unreadCount: number;
} {
  return {
    notifications: cachedSecurityNotifications,
    unreadCount: cachedSecurityUnread,
  };
}

export function updateCachedSecurityState(
  notifications: CachedManagerNotification[],
  unreadCount: number
): void {
  cachedSecurityNotifications = notifications;
  cachedSecurityUnread = unreadCount;
  cachedSecurityAt = Date.now();
}

export async function fetchSecurityNotificationsCached(
  force = false,
  maxAgeMs = 10_000
): Promise<{
  notifications: CachedManagerNotification[];
  unreadCount: number;
} | null> {
  if (
    !force &&
    cachedSecurityNotifications !== null &&
    Date.now() - cachedSecurityAt < maxAgeMs
  ) {
    return {
      notifications: cachedSecurityNotifications,
      unreadCount: cachedSecurityUnread,
    };
  }
  if (securityInFlight) return securityInFlight;
  securityInFlight = fetch("/api/auth/notifications")
    .then((r) => (r.ok ? r.json() : null))
    .then(
      (
        data: {
          notifications?: CachedManagerNotification[];
          unreadCount?: number;
        } | null
      ) => {
        if (!data) return null;
        const list = Array.isArray(data.notifications)
          ? data.notifications
          : cachedSecurityNotifications ?? [];
        const unread =
          typeof data.unreadCount === "number"
            ? data.unreadCount
            : list.filter((n) => !n.read).length;
        cachedSecurityNotifications = list;
        cachedSecurityUnread = unread;
        cachedSecurityAt = Date.now();
        return { notifications: list, unreadCount: unread };
      }
    )
    .catch(() => null)
    .finally(() => {
      securityInFlight = null;
    });
  return securityInFlight;
}

export function clearAllSectionCaches(): void {
  cachedAuthUser = null;
  cachedAuthUserAt = 0;
  cachedClients = null;
  cachedClientsAt = 0;
  cachedPosts = null;
  cachedPostsAt = 0;
  cachedSecurityNotifications = null;
  cachedSecurityUnread = 0;
  cachedSecurityAt = 0;
}
