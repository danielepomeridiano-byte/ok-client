import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "SUPABASE_SERVICE_ROLE_KEY mancante" },
      { status: 500 }
    );
  }

  const { data: clients, error: clientsError } = await admin
    .from("clients")
    .select("id, name, contact_email, language_code, public_token, reminder_days");

  if (clientsError || !clients) {
    return NextResponse.json(
      { error: "Errore lettura clienti" },
      { status: 500 }
    );
  }

  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  let remindedClients = 0;

  for (const client of clients) {
    if (!client.contact_email) continue;

    const { data: pendingPosts } = await admin
      .from("posts")
      .select("id, created_at, last_reminded_at")
      .eq("client_id", client.id)
      .eq("status", "pending");

    if (!pendingPosts || pendingPosts.length === 0) continue;

    const reminderDaysMs = Math.max(1, client.reminder_days ?? 3) * oneDayMs;
    const duePosts = pendingPosts.filter((post) => {
      if (post.last_reminded_at) {
        const lastReminded = new Date(post.last_reminded_at).getTime();
        if (now - lastReminded < oneDayMs) return false;
        return now - lastReminded >= reminderDaysMs;
      }
      const createdAt = new Date(post.created_at).getTime();
      return now - createdAt >= reminderDaysMs;
    });

    if (duePosts.length === 0) continue;

    const lang = client.language_code === "en" ? "en" : "it";
    const reviewUrl = `${appUrl}/review/${client.public_token}`;
    const count = pendingPosts.length;

    const subject =
      lang === "it"
        ? `[OkClient] Hai ${count} post in attesa di approvazione`
        : `[OkClient] You have ${count} posts awaiting approval`;

    const html =
      lang === "it"
        ? `
          <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
            <h2>Ciao ${client.name},</h2>
            <p>Ci sono <strong>${count}</strong> post in attesa della tua revisione su OkClient.</p>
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
            <p>You have <strong>${count}</strong> posts awaiting your review on OkClient.</p>
            <p style="margin-top:20px;">
              <a href="${reviewUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">
                Review posts now
              </a>
            </p>
          </div>
        `;

    const emailResult = await sendEmail({
      to: client.contact_email,
      subject,
      html,
    });

    if (emailResult.sent || emailResult.skipped) {
      const postIds = pendingPosts.map((p) => p.id);
      await admin
        .from("posts")
        .update({ last_reminded_at: new Date().toISOString() })
        .in("id", postIds);
      remindedClients += 1;
    }
  }

  return NextResponse.json({ ok: true, remindedClients });
}
