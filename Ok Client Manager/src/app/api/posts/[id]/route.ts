import { NextRequest, NextResponse } from "next/server";
import {
  normalizeTags,
  readPosts,
  sanitizeAspectRatio,
  sanitizePlatform,
  sanitizeStatus,
  writePosts,
  type PostShareRecord,
  type SocialPost,
} from "@/lib/postsStore";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const post = readPosts().find((p) => p.id === id);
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
    const body = (await request.json()) as Partial<SocialPost> & {
      addShare?: PostShareRecord;
    };

    const posts = readPosts();
    const idx = posts.findIndex((p) => p.id === id);
    if (idx < 0) {
      return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
    }

    const current = posts[idx];
    const nextSharedWith = Array.isArray(body.sharedWith)
      ? body.sharedWith
      : [...current.sharedWith];
    if (body.addShare && body.addShare.clientPhone) {
      nextSharedWith.push({
        clientName: body.addShare.clientName || body.addShare.clientPhone,
        clientPhone: body.addShare.clientPhone,
        sharedAt: body.addShare.sharedAt || new Date().toISOString(),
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
          ? sanitizePlatform(body.platform)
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
      clientName: optStr(body.clientName, current.clientName),
      clientPhone: optStr(body.clientPhone, current.clientPhone),
      status:
        body.status !== undefined
          ? sanitizeStatus(body.status)
          : body.addShare
            ? "inviato"
            : current.status,
      sharedWith: nextSharedWith,
      updatedAt: new Date().toISOString(),
    };

    posts[idx] = updated;
    writePosts(posts);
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
  const posts = readPosts();
  const next = posts.filter((p) => p.id !== id);
  if (next.length === posts.length) {
    return NextResponse.json({ error: "Post non trovato." }, { status: 404 });
  }
  writePosts(next);
  return NextResponse.json({ ok: true, id });
}
