"use client";

import { MOCK_USER_COOKIE, type MockUser } from "@/lib/supabase/mock";
import {
  cacheAvatarFile,
  markLocalAvatarMutation,
  saveManagerProfileCache,
} from "@/lib/avatarCache";

export interface ManagerProfileSnapshot {
  id: string;
  email: string;
  username?: string;
  name: string;
  phone: string;
  phoneVerified?: boolean;
  language?: "it" | "en";
  avatarUrl?: string;
}

export interface PersistManagerProfileOptions {
  avatarFile?: File;
  skipMessagingSync?: boolean;
}

export async function persistManagerProfile(
  profile: ManagerProfileSnapshot,
  options?: PersistManagerProfileOptions
): Promise<void> {
  markLocalAvatarMutation();

  if (options?.avatarFile && profile.avatarUrl) {
    await cacheAvatarFile(profile.id, profile.avatarUrl, options.avatarFile);
  }

  saveManagerProfileCache({
    id: profile.id,
    email: profile.email,
    username: profile.username,
    name: profile.name,
    phone: profile.phone,
    phoneVerified: profile.phoneVerified,
    avatarUrl: profile.avatarUrl,
    avatarResolved: true,
  });

  const updatedUser: MockUser = {
    id: profile.id,
    email: profile.email,
    username: profile.username,
    phone: profile.phone || undefined,
    phoneVerified: profile.phoneVerified,
    user_metadata: {
      full_name: profile.name,
      username: profile.username,
      preferred_language: profile.language ?? "it",
      phone: profile.phone || undefined,
      phone_verified: profile.phoneVerified,
      avatar_url: profile.avatarUrl || undefined,
    },
  };

  if (typeof document !== "undefined") {
    document.cookie = `${MOCK_USER_COOKIE}=${encodeURIComponent(
      JSON.stringify(updatedUser)
    )}; path=/; max-age=604800`;
  }

  if (typeof window !== "undefined") {
    try {
      const rawUsers = localStorage.getItem("okclient_mock_users");
      if (rawUsers) {
        const users = JSON.parse(rawUsers) as Array<
          MockUser & { password: string }
        >;
        const patched = users.map((u) =>
          u.email.toLowerCase() === profile.email.toLowerCase()
            ? { ...u, user_metadata: updatedUser.user_metadata }
            : u
        );
        localStorage.setItem("okclient_mock_users", JSON.stringify(patched));
      }
    } catch {
      // ignore
    }

    // Dispatch immediately so all mounted headers/settings update without waiting on network
    window.dispatchEvent(
      new CustomEvent("okclient-account-updated", { detail: profile })
    );
  }

  if (profile.phone && !options?.skipMessagingSync) {
    await fetch("/api/messaging/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: profile.id,
        role: "manager",
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        avatarUrl: profile.avatarUrl,
        removeAvatar: !profile.avatarUrl,
      }),
    }).catch(() => {});
  }
}

export async function uploadProfileAvatarFile(
  file: File
): Promise<string | null> {
  const formData = new FormData();
  formData.append("files", file);
  const uploadRes = await fetch("/api/messaging/upload", {
    method: "POST",
    body: formData,
  });
  if (!uploadRes.ok) return null;
  const uploadData = (await uploadRes.json()) as {
    attachments?: Array<{ url?: string }>;
  };
  return uploadData.attachments?.[0]?.url ?? null;
}
