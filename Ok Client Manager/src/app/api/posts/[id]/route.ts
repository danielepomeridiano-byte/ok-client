import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieName, userFromSession } from "@/lib/onlineBackend";
import {
  deletePostById,
  getPostById,
  normalizeTags,
  putPost,
  sanitizeAspectRatio,
  sanitizePlatform,
  sanitizeStatus,
  type PostShareRecord,
  type SocialPost,
} from "@/lib/postsStore";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const post = await getPostById(id);
  if (!post) {
    return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
  }
  return NextResponse.json({ post });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Partial<
      Omit<SocialPost, "reviewStatus"> & {
        reviewStatus?: SocialPost["reviewStatus"] | null;
      }
    > & {
      addShare?: PostShareRecord;
    };

    const current = await getPostById(id);
    if (!current) {
      return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
    }
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    const sessionUser = token ? await userFromSession(token).catch(() => null) : null;
    const nextSharedWith = Array.isArray(body.sharedWith)
      ? body.sharedWith
      : [...current.sharedWith];
    if (body.addShare && body.addShare.clientPhone) {
      nextSharedWith.push({
        clientName: body.addShare.clientName || body.addShare.clientPhone,
        clientPhone: body.addShare.clientPhone,
        sharedAt: body.addShare.sharedAt || new Date().toISOString(),
        channel: body.addShare.channel,
        clientId: body.addShare.clientId,
        reviewUrl: body.addShare.reviewUrl,
        approvalEnabled: body.addShare.approvalEnabled,
      });
    }

    const optStr = (val: unknown, fallback?: string) => {
      if (val === undefined) return fallback;
      if (val === null) return undefined;
      if (typeof val === "string") return val.trim() || undefined;
      return fallback;
    };

    const updated: SocialPost = {
      ...current,
      title: typeof body.title === "string" ? body.title.trim() : current.title,
      caption:
        typeof body.caption === "string" ? body.caption : current.caption,
      tags: body.tags !== undefined ? normalizeTags(body.tags) : current.tags,
      platform:
        body.platform !== undefined
          ? sanitizePlatform(body.platform, {
              allowLegacyX: current.platform === "x",
            })
          : current.platform,
      aspectRatio:
        body.aspectRatio !== undefined
          ? sanitizeAspectRatio(body.aspectRatio)
          : current.aspectRatio,
      imageUrl: optStr(body.imageUrl, current.imageUrl),
      imageId: optStr(body.imageId, current.imageId),
      imageName: optStr(body.imageName, current.imageName),
      imageMimeType: optStr(body.imageMimeType, current.imageMimeType),
      imageSize:
        body.imageSize === null
          ? undefined
          : typeof body.imageSize === "number" &&
              Number.isFinite(body.imageSize)
            ? body.imageSize
            : current.imageSize,
      altText: optStr(body.altText, current.altText),
      cta: optStr(body.cta, current.cta),
      link: optStr(body.link, current.link),
      location: optStr(body.location, current.location),
      scheduledAt: optStr(body.scheduledAt, current.scheduledAt),
      notes: optStr(body.notes, current.notes),
      ownerUserId: current.ownerUserId ?? sessionUser?.id,
      clientName: optStr(body.clientName, current.clientName),
      clientPhone: optStr(body.clientPhone, current.clientPhone),
      approvalEnabled:
        typeof body.approvalEnabled === "boolean"
          ? body.approvalEnabled
          : current.approvalEnabled,
      reviewStatus:
        body.reviewStatus === null
          ? undefined
          : body.reviewStatus === "pending" ||
              body.reviewStatus === "approved" ||
              body.reviewStatus === "rejected" ||
              body.reviewStatus === "changes_requested"
            ? body.reviewStatus
            : current.reviewStatus,
      reviewFeedback: optStr(body.reviewFeedback, current.reviewFeedback),
      reviewedAt: optStr(body.reviewedAt, current.reviewedAt),
      status:
        body.status !== undefined
          ? sanitizeStatus(body.status)
          : body.addShare
            ? "inviato"
            : current.status,
      sharedWith: nextSharedWith,
      updatedAt: new Date().toISOString(),
    };

    await putPost(updated);
    return NextResponse.json({ post: updated });
  } catch {
    return NextResponse.json(
      { error: "Impossibile aggiornare il post." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = await getPostById(id);
  if (!existing) {
    return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
  }
  await deletePostById(id);
  return NextResponse.json({ ok: true, id });
}
