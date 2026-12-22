import { NextRequest, NextResponse } from "next/server";
import { getSessionCookieName, userFromSession } from "@/lib/onlineBackend";
import {
  normalizeTags,
  putPost,
  readPosts,
  sanitizeAspectRatio,
  sanitizePlatform,
  sanitizeStatus,
  type SocialPost,
} from "@/lib/postsStore";

export async function GET() {
  const posts = (await readPosts()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  return NextResponse.json({ posts });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Partial<SocialPost>;
    const token = request.cookies.get(getSessionCookieName("manager"))?.value;
    const sessionUser = token ? await userFromSession(token).catch(() => null) : null;
    const now = new Date().toISOString();

    const post: SocialPost = {
      id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ownerUserId: sessionUser?.id,
      title: typeof body.title === "string" ? body.title.trim() : "",
      caption: typeof body.caption === "string" ? body.caption : "",
      tags: normalizeTags(body.tags),
      platform: sanitizePlatform(body.platform),
      aspectRatio: sanitizeAspectRatio(body.aspectRatio),
      imageUrl:
        typeof body.imageUrl === "string" && body.imageUrl.trim()
          ? body.imageUrl.trim()
          : undefined,
      imageId:
        typeof body.imageId === "string" && body.imageId.trim()
          ? body.imageId.trim()
          : undefined,
      imageName:
        typeof body.imageName === "string" && body.imageName.trim()
          ? body.imageName.trim()
          : undefined,
      imageMimeType:
        typeof body.imageMimeType === "string" && body.imageMimeType.trim()
          ? body.imageMimeType.trim()
          : undefined,
      imageSize:
        typeof body.imageSize === "number" && Number.isFinite(body.imageSize)
          ? body.imageSize
          : undefined,
      altText:
        typeof body.altText === "string" && body.altText.trim()
          ? body.altText.trim()
          : undefined,
      cta:
        typeof body.cta === "string" && body.cta.trim()
          ? body.cta.trim()
          : undefined,
      link:
        typeof body.link === "string" && body.link.trim()
          ? body.link.trim()
          : undefined,
      location:
        typeof body.location === "string" && body.location.trim()
          ? body.location.trim()
          : undefined,
      scheduledAt:
        typeof body.scheduledAt === "string" && body.scheduledAt.trim()
          ? body.scheduledAt.trim()
          : undefined,
      notes:
        typeof body.notes === "string" && body.notes.trim()
          ? body.notes.trim()
          : undefined,
      clientName:
        typeof body.clientName === "string" && body.clientName.trim()
          ? body.clientName.trim()
          : undefined,
      clientPhone:
        typeof body.clientPhone === "string" && body.clientPhone.trim()
          ? body.clientPhone.trim()
          : undefined,
      status: sanitizeStatus(body.status),
      sharedWith: Array.isArray(body.sharedWith) ? body.sharedWith : [],
      createdAt: now,
      updatedAt: now,
    };

    await putPost(post);

    return NextResponse.json({ post }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Impossibile salvare il post." },
      { status: 500 }
    );
  }
}
