import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { readPosts } from "@/lib/postsStore";
import type { SocialPost } from "@/lib/postTypes";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  DashboardOverviewClient,
  type DashboardClientApprovalItem,
  type DashboardClientSummary,
  type DashboardInitialProfile,
} from "@/components/dashboard/DashboardOverviewClient";

interface RawClientPost {
  id?: string;
  status?: string;
  channel?: string;
  scheduled_date?: string | null;
  caption?: string | null;
  client_feedback?: string | null;
  updated_at?: string | null;
}

interface RawClientRow {
  id: string;
  name: string;
  contact_email?: string | null;
  phone?: string | null;
  language_code?: string | null;
  public_token: string;
  posts?: RawClientPost[];
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, clientsRes, socialPostsRaw] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "email, username, full_name, phone, phone_verified, subscription_status, trial_ends_at, current_period_end"
      )
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("clients")
      .select(
        "id, name, contact_email, phone, language_code, public_token, created_at, posts(id, status, channel, scheduled_date, caption, client_feedback, updated_at)"
      )
      .order("created_at", { ascending: false }),
    readPosts()
      .then((list) =>
        [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      )
      .catch(() => [] as SocialPost[]),
  ]);

  const profileRow = profileRes?.data ?? null;
  const meta = user.user_metadata as
    | {
        full_name?: string;
        username?: string;
        role?: "manager" | "client";
        phone?: string;
        phone_verified?: boolean;
        avatar_url?: string;
      }
    | undefined;

  const email = (user.email ?? profileRow?.email ?? "").trim();
  const username =
    (user.username as string | undefined)?.trim() ||
    profileRow?.username?.trim() ||
    meta?.username?.trim() ||
    undefined;
  const name =
    meta?.full_name?.trim() ||
    profileRow?.full_name?.trim() ||
    username ||
    (email ? email.split("@")[0] : "Account");
  const phone =
    (user.phone as string | undefined)?.trim() ||
    meta?.phone?.trim() ||
    profileRow?.phone?.trim() ||
    "";
  const phoneVerified = Boolean(
    user.phoneVerified ??
      meta?.phone_verified ??
      profileRow?.phone_verified ??
      false
  );
  const role: "manager" | "client" =
    user.role === "client" || meta?.role === "client" ? "client" : "manager";

  const initialProfile: DashboardInitialProfile = {
    id: user.id,
    name,
    username,
    email,
    phone,
    phoneVerified,
    role,
    avatarUrl: meta?.avatar_url?.trim() || undefined,
    subscriptionStatus: profileRow?.subscription_status ?? null,
    trialEndsAt: profileRow?.trial_ends_at ?? null,
    currentPeriodEnd: profileRow?.current_period_end ?? null,
  };

  const rawClients: RawClientRow[] = Array.isArray(clientsRes?.data)
    ? (clientsRes.data as RawClientRow[])
    : [];

  const approvalItems: DashboardClientApprovalItem[] = [];
  const clients: DashboardClientSummary[] = rawClients.map((client) => {
    const posts = Array.isArray(client.posts) ? client.posts : [];
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let changes_requested = 0;

    for (const post of posts) {
      if (post.status === "pending") {
        pending += 1;
      } else if (post.status === "approved") {
        approved += 1;
      } else if (post.status === "rejected") {
        rejected += 1;
      } else if (post.status === "changes_requested") {
        changes_requested += 1;
      }

      if (
        post.id &&
        (post.status === "pending" ||
          post.status === "approved" ||
          post.status === "rejected" ||
          post.status === "changes_requested")
      ) {
        approvalItems.push({
          id: post.id,
          clientId: client.id,
          clientName: client.name,
          channel: post.channel ?? "social",
          status: post.status,
          caption: post.caption ?? "",
          scheduledDate: post.scheduled_date ?? null,
          feedback: post.client_feedback ?? null,
          updatedAt: post.updated_at ?? null,
        });
      }
    }

    return {
      id: client.id,
      name: client.name,
      contact_email: client.contact_email ?? "",
      phone: client.phone ?? "",
      language_code: client.language_code ?? "it",
      public_token: client.public_token,
      counts: {
        pending,
        approved,
        rejected,
        changes_requested,
      },
    };
  });

  return (
    <DashboardShell viewportFit>
      <DashboardOverviewClient
        initialProfile={initialProfile}
        initialClients={clients}
        initialApprovalItems={approvalItems}
        initialSocialPosts={socialPostsRaw}
      />
    </DashboardShell>
  );
}
