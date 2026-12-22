import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";
import { buildPostsReminderEmailTemplate } from "@/lib/emailService";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, { params }: RouteParams) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id, name, contact_email, language_code, public_token")
    .eq("id", id)
    .single();

  if (!client || !client.contact_email) {
    return NextResponse.json({ error: "Cliente non trovato" }, { status: 404 });
  }

  const { data: pendingPosts } = await supabase
    .from("posts")
    .select("id")
    .eq("client_id", client.id)
    .eq("status", "pending");

  if (!pendingPosts || pendingPosts.length === 0) {
    return NextResponse.json({ ok: true, noPending: true });
  }

  const lang = client.language_code === "en" ? "en" : "it";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const reviewUrl = `${appUrl}/review/${client.public_token}`;
  const count = pendingPosts.length;

  const template = buildPostsReminderEmailTemplate({
    clientName: client.name,
    pendingCount: count,
    reviewUrl,
    lang,
  });

  const result = await sendEmail({
    to: client.contact_email,
    subject: template.subject,
    html: template.html,
    text: template.text,
  });

  if (result.sent || result.skipped) {
    await supabase
      .from("posts")
      .update({ last_reminded_at: new Date().toISOString() })
      .in(
        "id",
        pendingPosts.map((p: any) => p.id)
      );
  }

  return NextResponse.json({ ok: true, ...result });
}
