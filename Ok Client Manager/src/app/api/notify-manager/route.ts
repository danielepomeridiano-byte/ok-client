import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email/resend";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      publicToken?: string;
      postId?: string;
    };

    if (!body.publicToken || !body.postId) {
      return NextResponse.json(
        { error: "Parametri mancanti" },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      console.info(
        "[OkClient Notify] SUPABASE_SERVICE_ROLE_KEY non configurata. Notifica saltata."
      );
      return NextResponse.json({ ok: true, skipped: true });
    }

    const { data: client } = await admin
      .from("clients")
      .select("id, name, user_id")
      .eq("public_token", body.publicToken)
      .single();

    if (!client) {
      return NextResponse.json({ error: "Token non valido" }, { status: 404 });
    }

    const { data: post } = await admin
      .from("posts")
      .select("id, client_id, channel, scheduled_date, status, client_feedback")
      .eq("id", body.postId)
      .eq("client_id", client.id)
      .single();

    if (!post) {
      return NextResponse.json({ error: "Post non trovato" }, { status: 404 });
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("email, preferred_language")
      .eq("id", client.user_id)
      .single();

    if (!profile?.email) {
      return NextResponse.json({ ok: true, skipped: true });
    }

    const lang = profile.preferred_language === "en" ? "en" : "it";
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const boardUrl = `${appUrl}/clients/${client.id}`;
    const isApproved = post.status === "approved";

    const formattedDate = post.scheduled_date
      ? new Intl.DateTimeFormat(lang === "it" ? "it-IT" : "en-US", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(post.scheduled_date))
      : lang === "it"
        ? "Data da definire"
        : "Date TBD";

    const subject =
      lang === "it"
        ? `[OkClient] ${client.name}: ${isApproved ? "Post approvato" : "Modifiche richieste"}`
        : `[OkClient] ${client.name}: ${isApproved ? "Post approved" : "Changes requested"}`;

    const feedbackBlock =
      !isApproved && post.client_feedback
        ? `<p style="margin:12px 0;padding:12px;border-radius:10px;background:#fff1f2;color:#881337;"><strong>${
            lang === "it" ? "Feedback del cliente:" : "Client feedback:"
          }</strong><br/>${post.client_feedback}</p>`
        : "";

    const html = `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:#0f172a;">
        <h2 style="margin-bottom:8px;">${
          lang === "it"
            ? isApproved
              ? "Post approvato"
              : "Modifiche richieste"
            : isApproved
              ? "Post approved"
              : "Changes requested"
        }</h2>
        <p><strong>${lang === "it" ? "Cliente" : "Client"}:</strong> ${client.name}</p>
        <p><strong>${lang === "it" ? "Canale" : "Channel"}:</strong> ${post.channel}</p>
        <p><strong>${lang === "it" ? "Data prevista" : "Scheduled date"}:</strong> ${formattedDate}</p>
        ${feedbackBlock}
        <p style="margin-top:20px;">
          <a href="${boardUrl}" style="display:inline-block;padding:10px 18px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:600;">
            ${lang === "it" ? "Apri bacheca cliente" : "Open client board"}
          </a>
        </p>
      </div>
    `;

    const result = await sendEmail({
      to: profile.email,
      subject,
      html,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[OkClient Notify] Errore:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
