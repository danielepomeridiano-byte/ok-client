import { NextRequest, NextResponse } from "next/server";
import {
  createSession,
  createUnifiedAccount,
  publicUser,
  sendWelcomeEmailForUser,
  type WelcomeEmailOutcome,
} from "@/lib/accountSecurity";
import {
  DEFAULT_EMAIL_FROM,
  DEFAULT_EMAIL_REPLY_TO,
} from "@/lib/emailService";
import { handleAuthError, readJsonBody, setSessionCookie } from "@/lib/authHttp";

export async function POST(request: NextRequest) {
  try {
    const body = await readJsonBody<{
      email?: string;
      password?: string;
      username?: string;
      fullName?: string;
      phone?: string;
      preferredLanguage?: string;
    }>(request);

    if (
      !body.email ||
      !body.password ||
      !body.phone ||
      (!body.username && !body.fullName)
    ) {
      return NextResponse.json(
        {
          error:
            "Campi obbligatori mancanti (email, password, telefono, username o nome).",
        },
        { status: 400 }
      );
    }

    const user = await createUnifiedAccount({
      email: body.email,
      password: body.password,
      username: body.username,
      fullName: body.fullName,
      phone: body.phone,
      role: "client",
      preferredLanguage: body.preferredLanguage,
    });

    const token = await createSession(user.id, "chat");
    const pub = publicUser(user);

    let welcomeEmail: WelcomeEmailOutcome;
    try {
      welcomeEmail = await sendWelcomeEmailForUser(pub, {
        appUrl: request.nextUrl.origin,
      });
    } catch {
      welcomeEmail = {
        sent: false,
        status: "failed",
        provider: "none",
        channel: "outbox_pending",
        from: DEFAULT_EMAIL_FROM,
        replyTo: DEFAULT_EMAIL_REPLY_TO,
        emailProviderConfigured: false,
        outboxId: "",
        reason: "Errore imprevisto durante la preparazione dell'email di benvenuto.",
      };
    }

    const res = NextResponse.json(
      { user: pub, welcomeEmail },
      { status: 201 }
    );
    setSessionCookie(request, res, token, "chat");
    return res;
  } catch (err) {
    return handleAuthError(err, "Errore durante la registrazione.");
  }
}
