import { sendTransactionalEmail } from "@/lib/emailService";

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailParams): Promise<{
  sent: boolean;
  skipped?: boolean;
  provider?: string;
  from?: string;
  error?: string;
}> {
  const result = await sendTransactionalEmail({
    to,
    subject,
    html,
    text,
  });

  if (!result.configured) {
    console.info(
      `[OkClient Email] Nessun provider email configurato (BREVO_API_KEY / GMAIL_SMTP_APP_PASSWORD / RESEND_API_KEY). Email saltata -> From: ${result.from} | To: ${to} | Subject: ${subject}`
    );
    return {
      sent: false,
      skipped: true,
      provider: result.provider,
      from: result.from,
    };
  }

  if (!result.sent) {
    console.error("[OkClient Email] Errore invio:", result.error);
    return {
      sent: false,
      provider: result.provider,
      from: result.from,
      error: result.error,
    };
  }

  return {
    sent: true,
    provider: result.provider,
    from: result.from,
  };
}
