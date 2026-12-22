import { NextRequest, NextResponse } from "next/server";
import { listRecords, putRecord } from "@/lib/cloudDb";
import {
  executeDataQuery,
  getSessionCookieName,
  userFromSession,
} from "@/lib/onlineBackend";
import { getPostById, putPost, type SocialPost } from "@/lib/postsStore";
import { PLATFORM_META } from "@/lib/postTypes";
import {
  buildWhatsAppReviewUrl,
  isValidNormalizedPhone,
  normalizeItalianPhone,
  toWhatsAppDigits,
} from "@/lib/whatsappPhone";

interface ClientRow extends Record<string, unknown> {
  id: string;
  user_id: string;
  name: string;
  contact_email?: string;
  phone?: string;
  language_code?: string;
  public_token: string;
  reminder_days?: number;
  created_at?: string;
}

interface ReviewPostRow extends Record<string, unknown> {
  id: string;
  client_id: string;
  social_post_id?: string;
  created_at?: string;
}

interface WhatsAppShareRequestBody {
  clientId?: string;
  phoneOverride?: string;
  approvalEnabled?: boolean;
  newClient?: {
    name?: string;
    phone?: string;
    email?: string;
    languageCode?: "it" | "en";
  };
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionToken = request.cookies.get(
      getSessionCookieName("manager")
    )?.value;
    const user = await userFromSession(sessionToken);
    if (!user) {
      return NextResponse.json({ error: "Non autenticato." }, { status: 401 });
    }
    if (user.role !== "manager") {
      return NextResponse.json(
        { error: "Operazione riservata ai Manager." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const post = await getPostById(id);
    if (!post) {
      return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
    }
    if (post.ownerUserId && post.ownerUserId !== user.id) {
      return NextResponse.json(
        { error: "Non autorizzato su questo post." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as WhatsAppShareRequestBody;
    const approvalEnabled = body.approvalEnabled !== false;
    let client: ClientRow | null = null;
    let normalizedPhone = "";

    if (body.newClient) {
      const name = String(body.newClient.name ?? "").trim();
      const rawPhone = String(body.newClient.phone ?? "").trim();
      const email = String(body.newClient.email ?? "").trim();
      const languageCode = body.newClient.languageCode === "en" ? "en" : "it";

      if (!name) {
        return NextResponse.json(
          { error: "Inserisci il nome del cliente." },
          { status: 400 }
        );
      }

      normalizedPhone = normalizeItalianPhone(rawPhone);
      if (!isValidNormalizedPhone(normalizedPhone) || !toWhatsAppDigits(normalizedPhone)) {
        return NextResponse.json(
          {
            error:
              "Inserisci un numero di telefono valido (es. 347 123 4567 oppure +39 347 123 4567).",
          },
          { status: 400 }
        );
      }

      const inserted = (await executeDataQuery(
        "clients",
        {
          operation: "insert",
          payload: {
            user_id: user.id,
            name,
            contact_email: email,
            phone: normalizedPhone,
            language_code: languageCode,
            reminder_days: 3,
          },
        },
        user
      )) as ClientRow[];

      client = inserted[0] ?? null;
    } else if (body.clientId) {
      const found = (await executeDataQuery(
        "clients",
        {
          operation: "select",
          eqFilters: [["id", body.clientId]],
        },
        user
      )) as ClientRow[];

      client = found[0] ?? null;
      if (!client) {
        return NextResponse.json(
          { error: "Cliente non trovato." },
          { status: 404 }
        );
      }

      const rawPhone =
        typeof body.phoneOverride === "string" && body.phoneOverride.trim()
          ? body.phoneOverride.trim()
          : String(client.phone ?? "").trim();

      normalizedPhone = normalizeItalianPhone(rawPhone);
      if (!isValidNormalizedPhone(normalizedPhone) || !toWhatsAppDigits(normalizedPhone)) {
        return NextResponse.json(
          {
            error:
              "Questo cliente non ha un numero di telefono valido. Aggiungilo per inviare su WhatsApp.",
          },
          { status: 400 }
        );
      }

      // Persist normalized +39 phone back on the client record if missing or unnormalized
      if (String(client.phone ?? "").trim() !== normalizedPhone) {
        const updatedRows = (await executeDataQuery(
          "clients",
          {
            operation: "update",
            eqFilters: [["id", client.id]],
            payload: { phone: normalizedPhone },
          },
          user
        )) as ClientRow[];
        if (updatedRows[0]) {
          client = updatedRows[0];
        } else {
          client = { ...client, phone: normalizedPhone };
        }
      }
    } else {
      return NextResponse.json(
        { error: "Seleziona un cliente o creane uno nuovo." },
        { status: 400 }
      );
    }

    if (!client || !client.public_token) {
      return NextResponse.json(
        { error: "Impossibile associare il cliente." },
        { status: 500 }
      );
    }

    const nowIso = new Date().toISOString();

    // Upsert corresponding reviewable post in app_posts (reusing existing review architecture)
    const allReviewPosts = await listRecords<ReviewPostRow>("app_posts");
    const existingReviewPost = allReviewPosts.find(
      (rp) =>
        rp.client_id === client!.id &&
        (rp.social_post_id === post.id ||
          (post.linkedReviewPostId && rp.id === post.linkedReviewPostId))
    );

    const reviewPostId = existingReviewPost?.id ?? crypto.randomUUID();
    const reviewPostCreatedAt = existingReviewPost?.created_at ?? nowIso;

    const reviewPostRecord = {
      id: reviewPostId,
      client_id: client.id,
      social_post_id: post.id,
      title: post.title,
      channel: post.platform,
      aspect_ratio: post.aspectRatio,
      scheduled_date: post.scheduledAt ?? null,
      image_url: post.imageUrl ?? null,
      image_name: post.imageName ?? null,
      image_mime_type: post.imageMimeType ?? null,
      caption: post.caption,
      tags: post.tags,
      cta: post.cta ?? null,
      link: post.link ?? null,
      location: post.location ?? null,
      status: "pending",
      approval_enabled: approvalEnabled,
      client_feedback: null,
      created_at: reviewPostCreatedAt,
      updated_at: nowIso,
    };

    await putRecord("app_posts", reviewPostId, reviewPostRecord, reviewPostCreatedAt);

    // Build secure public review URL using request origin (works seamlessly in local dev & production)
    const origin =
      request.nextUrl.origin && request.nextUrl.origin !== "null"
        ? request.nextUrl.origin
        : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const reviewUrl = `${origin.replace(/\/+$/, "")}/review/${client.public_token}?post=${encodeURIComponent(
      reviewPostId
    )}`;

    const platformLabel =
      PLATFORM_META[post.platform]?.label ?? "Social";

    const whatsappUrl = buildWhatsAppReviewUrl({
      phone: normalizedPhone,
      clientName: client.name,
      postTitle: post.title,
      platformLabel,
      reviewUrl,
      approvalEnabled,
    });

    const nextSharedWith = [
      ...(Array.isArray(post.sharedWith) ? post.sharedWith : []),
      {
        clientName: client.name,
        clientPhone: normalizedPhone,
        sharedAt: nowIso,
        channel: "whatsapp" as const,
        clientId: client.id,
        reviewUrl,
        approvalEnabled,
      },
    ];

    const updatedPost: SocialPost = {
      ...post,
      ownerUserId: post.ownerUserId ?? user.id,
      clientId: client.id,
      clientName: client.name,
      clientPhone: normalizedPhone,
      linkedReviewPostId: reviewPostId,
      reviewToken: client.public_token,
      approvalEnabled,
      reviewStatus: approvalEnabled ? "pending" : undefined,
      reviewFeedback: undefined,
      reviewedAt: undefined,
      status: "inviato",
      sharedWith: nextSharedWith,
      updatedAt: nowIso,
    };

    await putPost(updatedPost);

    return NextResponse.json({
      ok: true,
      post: updatedPost,
      client: {
        id: client.id,
        name: client.name,
        contact_email: client.contact_email ?? "",
        phone: normalizedPhone,
        public_token: client.public_token,
      },
      reviewPostId,
      reviewUrl,
      whatsappUrl,
      normalizedPhone,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Impossibile preparare l'invio su WhatsApp.",
      },
      { status: 500 }
    );
  }
}
