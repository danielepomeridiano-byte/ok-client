import { NextRequest, NextResponse } from "next/server";
import {
  normalizePhone,
  phonesMatch,
  readLiveActivities,
  setLiveActivity,
  type LiveActivityKind,
} from "@/lib/sharedStore";

export async function GET(request: NextRequest) {
  const userPhone = request.nextUrl.searchParams.get("userPhone") ?? "";
  if (!userPhone.trim()) {
    return NextResponse.json({ activities: [] });
  }

  const activities = (await readLiveActivities()).filter((a) =>
    phonesMatch(a.toPhone, userPhone)
  );
  if (activities.length === 0) {
    const etag = 'W/"act-0"';
    if (request.headers.get("if-none-match") === etag) {
      return new NextResponse(null, {
        status: 304,
        headers: { ETag: etag, "Cache-Control": "no-cache" },
      });
    }
    return NextResponse.json(
      { activities: [] },
      { headers: { ETag: etag, "Cache-Control": "no-cache" } }
    );
  }
  return NextResponse.json(
    { activities },
    { headers: { "Cache-Control": "no-cache" } }
  );
}

export async function POST(request: NextRequest) {
  let body: {
    fromPhone?: string;
    toPhone?: string;
    kind?: LiveActivityKind | null;
  };
  try {
    body = (await request.json()) as {
      fromPhone?: string;
      toPhone?: string;
      kind?: LiveActivityKind | null;
    };
  } catch {
    return NextResponse.json({ error: "Payload non valido" }, { status: 400 });
  }

  const fromPhone = normalizePhone(body.fromPhone ?? "");
  const toPhone = normalizePhone(body.toPhone ?? "");
  if (!fromPhone || !toPhone) {
    return NextResponse.json(
      { error: "fromPhone e toPhone obbligatori" },
      { status: 400 }
    );
  }

  const kind =
    body.kind === "typing" || body.kind === "recording" ? body.kind : null;
  await setLiveActivity(fromPhone, toPhone, kind);
  return NextResponse.json({ ok: true });
}
