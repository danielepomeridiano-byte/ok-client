import {
  batchDeleteRecords,
  batchPutRecords,
  getRecord,
  listRecords,
  putRecord,
} from "./cloudDb";
import {
  authenticateWithLockout,
  createManagerPostReviewNotification,
  createUnifiedAccount,
  createSession as createUnifiedSession,
  deleteSession as deleteUnifiedSession,
  publicUser as toPublicUser,
  userFromSession as resolveUserFromSession,
  type OnlineUser,
  type PublicUser,
} from "./accountSecurity";
import { getPostById, putPost } from "./postsStore";

export {
  AuthError,
  authenticateWithLockout,
  changeAuthenticatedCredentials,
  confirmPasswordRecovery,
  confirmPhoneVerification,
  createManagerPostReviewNotification,
  createUnifiedAccount,
  deriveDeterministicUsername,
  ensureAccountsMigrated,
  getRawUserFromSession,
  getSessionCookieName,
  hashPassword,
  listManagerSecurityNotifications,
  markManagerSecurityNotificationsRead,
  normalizePhoneE164,
  phonesMatch,
  requestPasswordRecovery,
  requestPhoneVerification,
  requestUsernameRecovery,
  revokeOtherSessions,
  upsertMessagingAccount,
  type AccountRole,
  type AuthOutboxEntry,
  type LockoutState,
  type LoginResult,
  type ManagerNotification,
  type ManagerPostReviewNotification,
  type ManagerSecurityNotification,
  type OnlineUser,
  type PublicUser,
} from "./accountSecurity";

export interface QuerySpec {
  operation: "select" | "insert" | "update" | "upsert" | "delete";
  payload?: unknown;
  eqFilters?: Array<[string, unknown]>;
  neqFilters?: Array<[string, unknown]>;
  inFilters?: Array<[string, unknown[]]>;
  orderCol?: string | null;
  orderAsc?: boolean;
  limitCount?: number | null;
}

export function publicUser(user: OnlineUser): PublicUser {
  return toPublicUser(user);
}

export async function createOnlineUser(input: {
  email: string;
  password: string;
  username?: string;
  fullName?: string;
  phone?: string;
  role?: "manager" | "client";
}) {
  return createUnifiedAccount({
    email: input.email,
    password: input.password,
    username: input.username,
    fullName: input.fullName,
    phone: input.phone,
    role: input.role ?? "manager",
  });
}

export async function verifyOnlineUser(identifierRaw: string, password: string) {
  const res = await authenticateWithLockout({
    identifier: identifierRaw,
    password,
    expectedRole: "manager",
  });
  return res.ok ? res.user ?? null : null;
}

export async function createSession(
  userId: string,
  app: "manager" | "chat" = "manager"
) {
  return createUnifiedSession(userId, app);
}

export async function userFromSession(token?: string | null): Promise<PublicUser | null> {
  return resolveUserFromSession(token);
}

export async function deleteSession(token?: string | null) {
  return deleteUnifiedSession(token);
}

type Row = Record<string, unknown>;
function matches(row: Row, spec: QuerySpec) {
  return (
    (spec.eqFilters ?? []).every(([k, v]) => row[k] === v) &&
    (spec.neqFilters ?? []).every(([k, v]) => row[k] !== v) &&
    (spec.inFilters ?? []).every(([k, arr]) => arr.includes(row[k]))
  );
}

async function filterScopedRows(
  table: string,
  rows: Row[],
  user: PublicUser | null,
  admin: boolean,
  cachedClients?: Row[]
): Promise<Row[]> {
  if (admin) return rows;
  if (!user) return [];
  if (table === "profiles") return rows.filter((r) => r.id === user.id);
  if (table === "clients") return rows.filter((r) => r.user_id === user.id);
  if (table === "posts") {
    const clients = cachedClients ?? (await listRecords<Row>("app_clients"));
    const own = new Set(
      clients.filter((c) => c.user_id === user.id).map((c) => c.id)
    );
    return rows.filter((r) => own.has(r.client_id));
  }
  return rows;
}

const RESTRICTED_PROFILE_FIELDS = new Set([
  "email",
  "username",
  "phone",
  "phone_verified",
  "role",
  "subscription_status",
  "stripe_customer_id",
]);

function sanitizeProfilePatch(patch: Row, admin: boolean): Row {
  if (admin) return patch;
  const safe: Row = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!RESTRICTED_PROFILE_FIELDS.has(k)) {
      safe[k] = v;
    }
  }
  return safe;
}

export async function executeDataQuery(
  table: string,
  spec: QuerySpec,
  user: PublicUser | null,
  admin = false
): Promise<Row[]> {
  if (!["profiles", "clients", "posts"].includes(table)) {
    throw new Error("Tabella non consentita.");
  }
  const collection = `app_${table}`;
  const [all, ownClientsForPosts] =
    table === "posts" && !admin && user
      ? await Promise.all([
          listRecords<Row>(collection),
          listRecords<Row>("app_clients"),
        ])
      : [await listRecords<Row>(collection), undefined];
  const visible = await filterScopedRows(
    table,
    all,
    user,
    admin,
    ownClientsForPosts
  );
  const visibleIds = new Set(visible.map((r) => r.id));

  if (spec.operation === "select") {
    let rows = visible.filter((r) => matches(r, spec));
    if (table === "clients") {
      const posts = await listRecords<Row>("app_posts");
      const postsByClient = new Map<unknown, Row[]>();
      for (const p of posts) {
        const list = postsByClient.get(p.client_id);
        if (list) list.push(p);
        else postsByClient.set(p.client_id, [p]);
      }
      rows = rows.map((client) => ({
        ...client,
        posts: postsByClient.get(client.id) ?? [],
      }));
    }
    if (spec.orderCol) {
      rows.sort(
        (a, b) =>
          String(a[spec.orderCol!] ?? "").localeCompare(
            String(b[spec.orderCol!] ?? "")
          ) * (spec.orderAsc === false ? -1 : 1)
      );
    }
    if (spec.limitCount) rows = rows.slice(0, spec.limitCount);
    return rows;
  }

  if (!admin && !user) throw new Error("Non autenticato.");
  const items = (Array.isArray(spec.payload) ? spec.payload : [spec.payload]).filter(
    Boolean
  ) as Row[];

  if (spec.operation === "insert" || spec.operation === "upsert") {
    const byId = new Map<unknown, Row>(all.map((r) => [r.id, r]));
    const ownClientIds =
      table === "posts" && !admin
        ? new Set(
            (ownClientsForPosts ?? [])
              .filter((c) => c.user_id === user!.id)
              .map((c) => c.id)
          )
        : null;
    const affected: Row[] = [];
    for (const item of items) {
      const row: Row =
        table === "profiles" ? sanitizeProfilePatch({ ...item }, admin) : { ...item };
      if (!row.id) row.id = crypto.randomUUID();
      if (!row.created_at) row.created_at = new Date().toISOString();
      if (table === "clients") {
        if (!admin) row.user_id = user!.id;
        if (!row.public_token) row.public_token = crypto.randomUUID();
      }
      if (table === "profiles" && !admin) row.id = user!.id;
      if (table === "posts" && !admin) {
        if (!ownClientIds?.has(row.client_id)) {
          throw new Error("Cliente non trovato.");
        }
      }
      const existing = byId.get(row.id);
      if (existing) {
        if (!admin && !visibleIds.has(row.id) && table !== "profiles") {
          throw new Error("Non autorizzato.");
        }
        const merged = { ...existing, ...row };
        byId.set(row.id, merged);
        affected.push(merged);
      } else {
        byId.set(row.id, row);
        affected.push(row);
      }
    }
    await batchPutRecords(
      affected.map((r) => ({
        collection,
        id: String(r.id),
        data: r,
        sortKey: String(r.created_at ?? r.id),
      }))
    );
    return affected;
  }

  if (spec.operation === "update") {
    const rawPatch = (spec.payload ?? {}) as Row;
    const patch =
      table === "profiles" ? sanitizeProfilePatch(rawPatch, admin) : rawPatch;
    const affected: Row[] = [];
    const nowIso = new Date().toISOString();
    for (const row of all) {
      if ((admin || visibleIds.has(row.id)) && matches(row, spec)) {
        affected.push({ ...row, ...patch, updated_at: nowIso });
      }
    }
    if (affected.length > 0) {
      await batchPutRecords(
        affected.map((r) => ({
          collection,
          id: String(r.id),
          data: r,
          sortKey: String(r.created_at ?? r.id),
        }))
      );
    }
    return affected;
  }

  const deleted = all.filter(
    (row) => (admin || visibleIds.has(row.id)) && matches(row, spec)
  );
  if (deleted.length > 0) {
    await batchDeleteRecords(
      deleted.map((row) => ({ collection, id: String(row.id) }))
    );
  }
  return deleted;
}

const UUID_TOKEN_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function reviewData(token: string, postId?: string | null) {
  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (!UUID_TOKEN_REGEX.test(cleanToken)) return null;

  const clients = await listRecords<Row>("app_clients");
  const client = clients.find((c) => c.public_token === cleanToken);
  if (!client) return null;

  const clientPosts = (await listRecords<Row>("app_posts"))
    .filter((p) => p.client_id === client.id)
    .sort((a, b) =>
      String(a.scheduled_date ?? a.created_at).localeCompare(
        String(b.scheduled_date ?? b.created_at)
      )
    );

  const cleanPostId = typeof postId === "string" ? postId.trim() : "";
  let selectedPosts = clientPosts;
  if (cleanPostId) {
    const matched = clientPosts.find(
      (p) => p.id === cleanPostId || p.social_post_id === cleanPostId
    );
    // Strict isolation: never fall back to other posts if an invalid/foreign postId was requested
    if (!matched) return null;
    selectedPosts = [matched];
  }

  return {
    client: {
      name: String(client.name ?? ""),
      language_code: client.language_code === "en" ? "en" : "it",
    },
    focusedPostId: cleanPostId ? String(selectedPosts[0]?.id ?? "") : null,
    posts: selectedPosts.map((p) => ({
      id: String(p.id),
      social_post_id:
        typeof p.social_post_id === "string" ? p.social_post_id : null,
      title: typeof p.title === "string" ? p.title : null,
      channel: String(p.channel ?? "instagram"),
      aspect_ratio:
        typeof p.aspect_ratio === "string" ? p.aspect_ratio : "4:5",
      scheduled_date:
        typeof p.scheduled_date === "string" ? p.scheduled_date : null,
      image_url: typeof p.image_url === "string" ? p.image_url : null,
      image_name: typeof p.image_name === "string" ? p.image_name : null,
      image_mime_type:
        typeof p.image_mime_type === "string" ? p.image_mime_type : null,
      caption: typeof p.caption === "string" ? p.caption : null,
      tags: Array.isArray(p.tags)
        ? p.tags.filter((t): t is string => typeof t === "string")
        : [],
      cta: typeof p.cta === "string" ? p.cta : null,
      link: typeof p.link === "string" ? p.link : null,
      location: typeof p.location === "string" ? p.location : null,
      status: String(p.status ?? "pending"),
      approval_enabled: p.approval_enabled !== false,
      client_feedback:
        typeof p.client_feedback === "string" ? p.client_feedback : null,
      updated_at: typeof p.updated_at === "string" ? p.updated_at : null,
    })),
  };
}

export async function submitReview(
  token: string,
  postId: string,
  status: string,
  feedback?: string | null
) {
  const cleanToken = typeof token === "string" ? token.trim() : "";
  if (!UUID_TOKEN_REGEX.test(cleanToken)) {
    throw new Error("Token non valido");
  }
  if (!["approved", "rejected", "changes_requested"].includes(status)) {
    throw new Error("Stato non valido");
  }
  const typedStatus = status as "approved" | "rejected" | "changes_requested";
  const trimmedFeedback =
    typeof feedback === "string" ? feedback.trim().slice(0, 2000) : "";

  if (typedStatus === "changes_requested" && !trimmedFeedback) {
    throw new Error("Inserisci una nota per spiegare le modifiche richieste.");
  }

  const normalizedFeedback =
    typedStatus === "changes_requested"
      ? trimmedFeedback
      : typedStatus === "rejected"
        ? trimmedFeedback || null
        : null;

  const [clients, existingPost] = await Promise.all([
    listRecords<Row>("app_clients"),
    getRecord<Row>("app_posts", postId),
  ]);
  const client = clients.find((c) => c.public_token === cleanToken);
  if (!client) throw new Error("Token non valido");
  if (!existingPost || existingPost.client_id !== client.id) {
    throw new Error("Post non trovato");
  }
  if (existingPost.approval_enabled === false) {
    throw new Error("Le azioni di approvazione non sono attive per questo post.");
  }

  // Idempotency guard: avoid duplicate status writes and duplicate notifications on repeat clicks
  const existingFeedback =
    typeof existingPost.client_feedback === "string"
      ? existingPost.client_feedback.trim() || null
      : null;
  if (
    existingPost.status === typedStatus &&
    existingFeedback === normalizedFeedback
  ) {
    return {
      ...existingPost,
      idempotent: true,
      notificationCreated: false,
    };
  }

  const nowIso = new Date().toISOString();
  const updated: Row = {
    ...existingPost,
    status: typedStatus,
    client_feedback: normalizedFeedback,
    updated_at: nowIso,
  };
  await putRecord(
    "app_posts",
    String(updated.id),
    updated,
    String(updated.created_at ?? updated.id)
  );

  // Sync review decision back to the linked SocialPost in Post Studio if present
  const socialPostId =
    typeof existingPost.social_post_id === "string"
      ? existingPost.social_post_id
      : undefined;
  let resolvedTitle =
    typeof existingPost.title === "string" && existingPost.title.trim()
      ? existingPost.title.trim()
      : "";
  let resolvedPlatform =
    typeof existingPost.channel === "string" && existingPost.channel.trim()
      ? existingPost.channel.trim()
      : "instagram";

  if (socialPostId) {
    const socialPost = await getPostById(socialPostId);
    if (socialPost) {
      if (!resolvedTitle && socialPost.title.trim()) {
        resolvedTitle = socialPost.title.trim();
      }
      resolvedPlatform = socialPost.platform || resolvedPlatform;
      await putPost({
        ...socialPost,
        clientId: String(client.id),
        clientName: String(client.name ?? socialPost.clientName ?? ""),
        linkedReviewPostId: String(updated.id),
        reviewToken: cleanToken,
        reviewStatus: typedStatus,
        reviewFeedback: normalizedFeedback ?? undefined,
        reviewedAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  if (!resolvedTitle) {
    const cap =
      typeof existingPost.caption === "string" ? existingPost.caption.trim() : "";
    resolvedTitle = cap ? cap.slice(0, 64) : "Post social";
  }

  // Create immediate in-app notification for the owning Manager account
  const ownerUserId =
    typeof client.user_id === "string" ? client.user_id.trim() : "";
  let notificationCreated = false;
  if (ownerUserId) {
    const created = await createManagerPostReviewNotification({
      ownerUserId,
      clientId: String(client.id),
      clientName: String(client.name ?? "Cliente"),
      postId: String(updated.id),
      socialPostId,
      postTitle: resolvedTitle,
      platform: resolvedPlatform,
      reviewStatus: typedStatus,
      feedback: normalizedFeedback,
    });
    notificationCreated = Boolean(created);
  }

  return {
    ...updated,
    idempotent: false,
    notificationCreated,
  };
}
