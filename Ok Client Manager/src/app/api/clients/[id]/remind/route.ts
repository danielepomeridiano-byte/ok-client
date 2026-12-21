import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/resend";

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

  const subject =
    lang === "it"
      ? `[OkClient] Promemoria: ${count} post in attesa di approvazione`
      : `[OkClient] Reminder: ${count} posts awaiting approval`;

  const html =
    lang === "it"
      ? `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
          <h2>Ciao ${client.name},</h2>
          <p>Ci sono <strong>${count}</strong> post in attesa della tua approvazione su OkClient.</p>
          <p style="margin-top:20px;">
            <a href="${reviewUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">
              Revisiona i post ora
            </a>
          </p>
        </div>
      `
      : `
        <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
          <h2>Hi ${client.name},</h2>
          <p>You have <strong>${count}</strong> posts awaiting your approval on OkClient.</p>
          <p style="margin-top:20px;">
            <a href="${reviewUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">
              Review posts now
            </a>
          </p>
        </div>
      `;

  const result = await sendEmail({
    to: client.contact_email,
    subject,
    html,
  });

  if (result.sent || result.skipped) {
    await supabase
      .from("posts")
      .update({ last_reminded_at: new Date().toISOString() })
      .in(
        "id",
        pendingPosts.map((p) => p.id)
      );
  }

  return NextResponse.json({ ok: true, ...result });
}
