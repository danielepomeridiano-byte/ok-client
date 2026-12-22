import { getRuntimeEnvVar } from "./cloudDb";

export const DEFAULT_EMAIL_FROM_NAME = "OkClient Team";
export const DEFAULT_EMAIL_FROM_ADDRESS = "teamokclient@gmail.com";
export const DEFAULT_EMAIL_REPLY_TO = "teamokclient@gmail.com";
export const DEFAULT_EMAIL_FROM = `${DEFAULT_EMAIL_FROM_NAME} <${DEFAULT_EMAIL_FROM_ADDRESS}>`;

export type EmailProviderName = "brevo" | "gmail_smtp" | "resend" | "none";
export type EmailDeliveryChannel =
  | "brevo"
  | "gmail_smtp"
  | "resend"
  | "outbox_pending";

export interface EmailSenderConfig {
  fromName: string;
  fromAddress: string;
  from: string;
  replyTo: string;
}

export interface EmailProviderStatus {
  configured: boolean;
  provider: EmailProviderName;
  channel: EmailDeliveryChannel;
  sender: EmailSenderConfig;
}

export interface SendTransactionalEmailParams {
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface SendTransactionalEmailResult {
  sent: boolean;
  configured: boolean;
  provider: EmailProviderName;
  channel: EmailDeliveryChannel;
  from: string;
  replyTo: string;
  messageId?: string;
  error?: string;
}

export function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeHeaderUtf8(value: string): string {
  const clean = sanitizeHeaderValue(value);
  if (/^[\x20-\x7E]*$/.test(clean)) return clean;
  const bytes = new TextEncoder().encode(clean);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function toBase64Utf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function wrapBase64Lines(b64: string, lineLength = 76): string {
  const out: string[] = [];
  for (let i = 0; i < b64.length; i += lineLength) {
    out.push(b64.slice(i, i + lineLength));
  }
  return out.join("\r\n");
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function resolveEmailSender(): Promise<EmailSenderConfig> {
  const fromName =
    sanitizeHeaderValue((await getRuntimeEnvVar("EMAIL_FROM_NAME")) || "") ||
    DEFAULT_EMAIL_FROM_NAME;
  const fromAddress =
    sanitizeHeaderValue((await getRuntimeEnvVar("EMAIL_FROM_ADDRESS")) || "")
      .toLowerCase() || DEFAULT_EMAIL_FROM_ADDRESS;
  const replyTo =
    sanitizeHeaderValue((await getRuntimeEnvVar("EMAIL_REPLY_TO")) || "")
      .toLowerCase() || fromAddress;

  return {
    fromName,
    fromAddress,
    from: `${fromName} <${fromAddress}>`,
    replyTo,
  };
}

export async function getEmailProviderStatus(): Promise<EmailProviderStatus> {
  const sender = await resolveEmailSender();
  const preferredRaw = (
    (await getRuntimeEnvVar("EMAIL_PROVIDER")) || "auto"
  )
    .trim()
    .toLowerCase();

  const brevoApiKey = await getRuntimeEnvVar("BREVO_API_KEY");
  const gmailAppPassword = await getRuntimeEnvVar("GMAIL_SMTP_APP_PASSWORD");
  const resendApiKey = await getRuntimeEnvVar("RESEND_API_KEY");

  if (preferredRaw === "brevo") {
    return brevoApiKey
      ? { configured: true, provider: "brevo", channel: "brevo", sender }
      : { configured: false, provider: "none", channel: "outbox_pending", sender };
  }
  if (preferredRaw === "gmail_smtp" || preferredRaw === "gmail" || preferredRaw === "smtp") {
    return gmailAppPassword
      ? {
          configured: true,
          provider: "gmail_smtp",
          channel: "gmail_smtp",
          sender,
        }
      : { configured: false, provider: "none", channel: "outbox_pending", sender };
  }
  if (preferredRaw === "resend") {
    return resendApiKey
      ? { configured: true, provider: "resend", channel: "resend", sender }
      : { configured: false, provider: "none", channel: "outbox_pending", sender };
  }

  // Auto-selection: Brevo API (native HTTPS on Workers) -> Gmail SMTP -> Resend
  if (brevoApiKey) {
    return { configured: true, provider: "brevo", channel: "brevo", sender };
  }
  if (gmailAppPassword) {
    return {
      configured: true,
      provider: "gmail_smtp",
      channel: "gmail_smtp",
      sender,
    };
  }
  if (resendApiKey) {
    return { configured: true, provider: "resend", channel: "resend", sender };
  }

  return {
    configured: false,
    provider: "none",
    channel: "outbox_pending",
    sender,
  };
}

async function sendViaBrevo(
  params: SendTransactionalEmailParams,
  sender: EmailSenderConfig,
  apiKey: string
): Promise<SendTransactionalEmailResult> {
  const replyToEmail = sanitizeHeaderValue(params.replyTo || sender.replyTo);
  const textContent = params.text?.trim() || htmlToPlainText(params.html);

  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: sender.fromName,
          email: sender.fromAddress,
        },
        replyTo: {
          name: sender.fromName,
          email: replyToEmail,
        },
        to: [
          {
            email: sanitizeHeaderValue(params.to),
            ...(params.toName?.trim() ? { name: sanitizeHeaderValue(params.toName) } : {}),
          },
        ],
        subject: sanitizeHeaderValue(params.subject),
        htmlContent: params.html,
        textContent,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        sent: false,
        configured: true,
        provider: "brevo",
        channel: "brevo",
        from: sender.from,
        replyTo: replyToEmail,
        error: `Brevo HTTP ${res.status}${body ? `: ${body.slice(0, 140)}` : ""}`,
      };
    }

    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return {
      sent: true,
      configured: true,
      provider: "brevo",
      channel: "brevo",
      from: sender.from,
      replyTo: replyToEmail,
      messageId: data.messageId,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      provider: "brevo",
      channel: "brevo",
      from: sender.from,
      replyTo: replyToEmail,
      error: err instanceof Error ? err.message : "Errore rete Brevo API",
    };
  }
}

interface SmtpSocketLike {
  write(chunk: string): boolean;
  end(): void;
  destroy(): void;
  on(event: string, listener: (...args: unknown[]) => void): void;
  off?(event: string, listener: (...args: unknown[]) => void): void;
  removeListener?(event: string, listener: (...args: unknown[]) => void): void;
}

function buildMimeMessage(params: {
  sender: EmailSenderConfig;
  replyTo: string;
  to: string;
  toName?: string;
  subject: string;
  html: string;
  text: string;
}): string {
  const boundary = `okclient_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const msgIdDomain = params.sender.fromAddress.split("@")[1] || "okclient.app";
  const msgId = `<${Date.now()}.${Math.random().toString(36).slice(2, 10)}@${msgIdDomain}>`;
  const fromHeader = `${encodeHeaderUtf8(params.sender.fromName)} <${params.sender.fromAddress}>`;
  const replyToHeader = `${encodeHeaderUtf8(params.sender.fromName)} <${params.replyTo}>`;
  const toHeader = params.toName?.trim()
    ? `${encodeHeaderUtf8(params.toName)} <${sanitizeHeaderValue(params.to)}>`
    : sanitizeHeaderValue(params.to);

  const lines = [
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${msgId}`,
    `From: ${fromHeader}`,
    `Reply-To: ${replyToHeader}`,
    `To: ${toHeader}`,
    `Subject: ${encodeHeaderUtf8(params.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64Lines(toBase64Utf8(params.text)),
    "",
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64Lines(toBase64Utf8(params.html)),
    "",
    `--${boundary}--`,
    "",
  ];

  // RFC 5321 dot-stuffing
  return lines
    .join("\r\n")
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
}

function createSmtpResponseReader(socket: SmtpSocketLike, timeoutMs = 12_000) {
  let buffer = "";
  let closed = false;
  let lastError: Error | null = null;
  const waiters: Array<{
    resolve: (res: { code: number; text: string }) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];

  function flushWaiters() {
    while (waiters.length > 0) {
      const lines = buffer.split("\r\n");
      let completeIdx = -1;
      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i];
        if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
          completeIdx = i;
          break;
        }
      }
      if (completeIdx === -1) break;

      const consumed = lines.slice(0, completeIdx + 1);
      buffer = lines.slice(completeIdx + 1).join("\r\n");
      const lastLine = consumed[consumed.length - 1] || "";
      const code = parseInt(lastLine.slice(0, 3), 10) || 0;
      const waiter = waiters.shift()!;
      clearTimeout(waiter.timer);
      waiter.resolve({ code, text: consumed.join("\n") });
    }
  }

  function rejectAll(err: Error) {
    lastError = err;
    while (waiters.length > 0) {
      const w = waiters.shift()!;
      clearTimeout(w.timer);
      w.reject(err);
    }
  }

  socket.on("data", (chunk: unknown) => {
    buffer += typeof chunk === "string" ? chunk : Buffer.from(chunk as Uint8Array).toString("utf8");
    flushWaiters();
  });
  socket.on("error", (err: unknown) => {
    rejectAll(err instanceof Error ? err : new Error("Errore connessione SMTP"));
  });
  socket.on("close", () => {
    closed = true;
    if (waiters.length > 0) {
      rejectAll(lastError ?? new Error("Connessione SMTP chiusa dal server"));
    }
  });

  function readResponse(): Promise<{ code: number; text: string }> {
    return new Promise((resolve, reject) => {
      if (lastError) {
        reject(lastError);
        return;
      }
      if (closed) {
        reject(new Error("Connessione SMTP già chiusa"));
        return;
      }
      const timer = setTimeout(() => {
        const idx = waiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) waiters.splice(idx, 1);
        reject(new Error("Timeout risposta server SMTP"));
      }, timeoutMs);
      waiters.push({ resolve, reject, timer });
      flushWaiters();
    });
  }

  async function command(
    cmd: string,
    expectedCodes: number[]
  ): Promise<{ code: number; text: string }> {
    socket.write(`${cmd}\r\n`);
    const res = await readResponse();
    if (!expectedCodes.includes(res.code)) {
      throw new Error(`SMTP ${res.code}: ${res.text.slice(0, 140)}`);
    }
    return res;
  }

  return { readResponse, command };
}

async function sendViaGmailSmtp(
  params: SendTransactionalEmailParams,
  sender: EmailSenderConfig,
  appPassword: string
): Promise<SendTransactionalEmailResult> {
  const replyToEmail = sanitizeHeaderValue(params.replyTo || sender.replyTo);
  const smtpUser =
    sanitizeHeaderValue((await getRuntimeEnvVar("GMAIL_SMTP_USER")) || "")
      .toLowerCase() || sender.fromAddress;
  const smtpHost =
    sanitizeHeaderValue((await getRuntimeEnvVar("GMAIL_SMTP_HOST")) || "") ||
    "smtp.gmail.com";
  const rawPort = Number(
    (await getRuntimeEnvVar("GMAIL_SMTP_PORT")) || "465"
  );
  const smtpPort = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const cleanAppPassword = appPassword.replace(/\s+/g, "");
  const textContent = params.text?.trim() || htmlToPlainText(params.html);

  let socket: SmtpSocketLike | null = null;
  try {
    const tls = await import("node:tls");

    if (smtpPort === 587) {
      const net = await import("node:net");
      const plainSocket = await new Promise<SmtpSocketLike>((resolve, reject) => {
        const s = net.connect({ host: smtpHost, port: smtpPort });
        const timer = setTimeout(() => {
          s.destroy();
          reject(new Error("Timeout connessione TCP SMTP"));
        }, 10_000);
        s.once("connect", () => {
          clearTimeout(timer);
          resolve(s as unknown as SmtpSocketLike);
        });
        s.once("error", (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });
      socket = plainSocket;
      const preReader = createSmtpResponseReader(plainSocket);
      const greeting = await preReader.readResponse();
      if (greeting.code !== 220) {
        throw new Error(`SMTP greeting ${greeting.code}`);
      }
      await preReader.command("EHLO okclient.app", [250]);
      await preReader.command("STARTTLS", [220]);

      socket = await new Promise<SmtpSocketLike>((resolve, reject) => {
        const upgraded = tls.connect(
          {
            socket: plainSocket as unknown as import("node:net").Socket,
            servername: smtpHost,
          },
          () => resolve(upgraded as unknown as SmtpSocketLike)
        );
        upgraded.once("error", reject);
      });
    } else {
      socket = await new Promise<SmtpSocketLike>((resolve, reject) => {
        const s = tls.connect(
          {
            host: smtpHost,
            port: smtpPort,
            servername: smtpHost,
          },
          () => {
            clearTimeout(timer);
            resolve(s as unknown as SmtpSocketLike);
          }
        );
        const timer = setTimeout(() => {
          s.destroy();
          reject(new Error("Timeout connessione TLS SMTP"));
        }, 10_000);
        s.once("error", (err) => {
          clearTimeout(timer);
          reject(err);
        });
      });
    }

    const reader = createSmtpResponseReader(socket);
    if (smtpPort !== 587) {
      const greeting = await reader.readResponse();
      if (greeting.code !== 220) {
        throw new Error(`SMTP greeting ${greeting.code}`);
      }
    }

    await reader.command("EHLO okclient.app", [250]);
    await reader.command("AUTH LOGIN", [334]);
    await reader.command(toBase64Utf8(smtpUser), [334]);
    await reader.command(toBase64Utf8(cleanAppPassword), [235]);
    await reader.command(`MAIL FROM:<${sender.fromAddress}>`, [250]);
    await reader.command(`RCPT TO:<${sanitizeHeaderValue(params.to)}>`, [250, 251]);
    await reader.command("DATA", [354]);

    const mime = buildMimeMessage({
      sender,
      replyTo: replyToEmail,
      to: params.to,
      toName: params.toName,
      subject: params.subject,
      html: params.html,
      text: textContent,
    });
    socket.write(`${mime}\r\n.\r\n`);
    const dataRes = await reader.readResponse();
    if (dataRes.code !== 250) {
      throw new Error(`SMTP DATA ${dataRes.code}: ${dataRes.text.slice(0, 140)}`);
    }

    await reader.command("QUIT", [221]).catch(() => {});
    socket.end();

    return {
      sent: true,
      configured: true,
      provider: "gmail_smtp",
      channel: "gmail_smtp",
      from: sender.from,
      replyTo: replyToEmail,
      messageId: dataRes.text.trim().slice(0, 120),
    };
  } catch (err) {
    try {
      socket?.destroy();
    } catch {
      // ignore
    }
    const safeMsg =
      err instanceof Error
        ? err.message.replace(cleanAppPassword, "[REDACTED]")
        : "Errore invio Gmail SMTP";
    return {
      sent: false,
      configured: true,
      provider: "gmail_smtp",
      channel: "gmail_smtp",
      from: sender.from,
      replyTo: replyToEmail,
      error: safeMsg,
    };
  }
}

async function sendViaResend(
  params: SendTransactionalEmailParams,
  sender: EmailSenderConfig,
  apiKey: string
): Promise<SendTransactionalEmailResult> {
  const from =
    sanitizeHeaderValue((await getRuntimeEnvVar("RESEND_FROM_EMAIL")) || "") ||
    sender.from;
  const replyToEmail = sanitizeHeaderValue(params.replyTo || sender.replyTo);
  const textContent = params.text?.trim() || htmlToPlainText(params.html);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        reply_to: replyToEmail,
        to: sanitizeHeaderValue(params.to),
        subject: sanitizeHeaderValue(params.subject),
        html: params.html,
        text: textContent,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        sent: false,
        configured: true,
        provider: "resend",
        channel: "resend",
        from,
        replyTo: replyToEmail,
        error: `Resend HTTP ${res.status}${text ? `: ${text.slice(0, 140)}` : ""}`,
      };
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return {
      sent: true,
      configured: true,
      provider: "resend",
      channel: "resend",
      from,
      replyTo: replyToEmail,
      messageId: data.id,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      provider: "resend",
      channel: "resend",
      from,
      replyTo: replyToEmail,
      error: err instanceof Error ? err.message : "Errore rete Resend API",
    };
  }
}

export async function sendTransactionalEmail(
  params: SendTransactionalEmailParams
): Promise<SendTransactionalEmailResult> {
  const status = await getEmailProviderStatus();
  const replyToEmail = sanitizeHeaderValue(params.replyTo || status.sender.replyTo);

  if (!status.configured || status.provider === "none") {
    return {
      sent: false,
      configured: false,
      provider: "none",
      channel: "outbox_pending",
      from: status.sender.from,
      replyTo: replyToEmail,
    };
  }

  if (status.provider === "brevo") {
    const apiKey = (await getRuntimeEnvVar("BREVO_API_KEY")) || "";
    return sendViaBrevo(params, status.sender, apiKey);
  }

  if (status.provider === "gmail_smtp") {
    const appPassword = (await getRuntimeEnvVar("GMAIL_SMTP_APP_PASSWORD")) || "";
    return sendViaGmailSmtp(params, status.sender, appPassword);
  }

  if (status.provider === "resend") {
    const apiKey = (await getRuntimeEnvVar("RESEND_API_KEY")) || "";
    return sendViaResend(params, status.sender, apiKey);
  }

  return {
    sent: false,
    configured: false,
    provider: "none",
    channel: "outbox_pending",
    from: status.sender.from,
    replyTo: replyToEmail,
  };
}

const DEFAULT_MANAGER_ICON_URL =
  "https://ok-client-manager.danielepomeridiano.workers.dev/ok-icon.png";
const DEFAULT_CHAT_ICON_URL =
  "https://ok-client-chat.danielepomeridiano.workers.dev/ok-icon.png";

function resolveBrandIconUrl(url?: string, role?: "manager" | "client"): string {
  const clean = (url || "").trim();
  if (clean) {
    try {
      const parsed = new URL(clean);
      const host = parsed.hostname.toLowerCase();
      if (
        parsed.protocol === "https:" &&
        host !== "localhost" &&
        host !== "127.0.0.1"
      ) {
        return `${parsed.origin}/ok-icon.png`;
      }
    } catch {
      // fallback below
    }
  }
  return role === "client" ? DEFAULT_CHAT_ICON_URL : DEFAULT_MANAGER_ICON_URL;
}

function renderKeyValueRows(
  rows: Array<{ label: string; valueHtml: string }>
): string {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0 20px;border-collapse:collapse;border-top:1px solid #edf2f6;">
    ${rows
      .map(
        (row) => `<tr>
      <td style="padding:10px 12px 10px 0;border-bottom:1px solid #edf2f6;font-size:13px;line-height:1.5;color:#64748b;width:132px;vertical-align:top;">${escapeHtml(row.label)}</td>
      <td style="padding:10px 0;border-bottom:1px solid #edf2f6;font-size:14px;line-height:1.5;color:#0f172a;font-weight:600;vertical-align:top;word-break:break-word;">${row.valueHtml}</td>
    </tr>`
      )
      .join("")}
  </table>`;
}

function renderPrimaryButton(href: string, label: string): string {
  return `<p style="margin:22px 0 20px;">
    <a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:600;line-height:1.2;text-decoration:none;">
      ${escapeHtml(label)}
    </a>
  </p>`;
}

function wrapOkClientEmailLayout(input: {
  brandLabel?: string;
  title: string;
  preheader?: string;
  bodyHtml: string;
  footerNote?: string;
  accent?: "manager" | "chat" | "security";
  iconUrl?: string;
}): string {
  const brandLabel = input.brandLabel || "OkClient";
  const iconUrl = input.iconUrl || DEFAULT_MANAGER_ICON_URL;
  const accentLine =
    input.accent === "chat"
      ? "background-color:#00a876;background-image:linear-gradient(90deg,#7d93a3 0%,#00c48c 65%,#0ea5e9 100%);"
      : input.accent === "security"
        ? "background-color:#475569;background-image:linear-gradient(90deg,#64748b 0%,#94a3b8 55%,#b91c1c 100%);"
        : "background-color:#7d93a3;background-image:linear-gradient(90deg,#7d93a3 0%,#38bdf8 60%,#0284c7 100%);";

  return `<!DOCTYPE html>
<html lang="it">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#eaf0f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;-webkit-font-smoothing:antialiased;">
  ${
    input.preheader
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#eaf0f5;">${escapeHtml(input.preheader)}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#eaf0f5;background-image:linear-gradient(180deg,#e3ebf2 0%,#eef3f7 100%);padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #d5e1ea;border-radius:18px;overflow:hidden;box-shadow:0 12px 30px -18px rgba(15,23,42,0.18);">
          <tr>
            <td style="height:3px;font-size:0;line-height:0;${accentLine}">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 28px 26px;font-size:15px;line-height:1.65;color:#334155;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 22px;border-bottom:1px solid #edf2f6;">
                <tr>
                  <td style="padding:0 0 18px;vertical-align:middle;width:42px;">
                    <img src="${escapeHtml(iconUrl)}" width="32" height="32" alt="✓" style="display:block;width:32px;height:32px;border-radius:9px;border:0;outline:none;text-decoration:none;background-color:#eaf1f6;color:#0f172a;font-size:16px;font-weight:700;line-height:32px;text-align:center;" />
                  </td>
                  <td style="padding:0 0 18px;vertical-align:middle;">
                    <span style="font-size:15px;font-weight:700;letter-spacing:-0.015em;color:#0f172a;">${escapeHtml(brandLabel)}</span>
                  </td>
                </tr>
              </table>

              <h1 style="margin:0 0 14px;font-size:21px;line-height:1.3;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">
                ${escapeHtml(input.title)}
              </h1>

              ${input.bodyHtml}

              <div style="margin:26px 0 0;padding:18px 0 0;border-top:1px solid #edf2f6;font-size:12.5px;line-height:1.6;color:#64748b;">
                ${
                  input.footerNote
                    ? `<p style="margin:0 0 10px;color:#475569;">${escapeHtml(input.footerNote)}</p>`
                    : ""
                }
                <p style="margin:0;color:#475569;">
                  <strong style="color:#0f172a;">OkClient Team</strong> &middot;
                  <a href="mailto:${DEFAULT_EMAIL_REPLY_TO}" style="color:#0369a1;text-decoration:none;">${DEFAULT_EMAIL_REPLY_TO}</a>
                </p>
                <p style="margin:4px 0 0;font-size:11.5px;color:#94a3b8;">
                  Comunicazione automatica relativa al tuo account OkClient. Non rispondere condividendo password o codici personali.
                </p>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmailTemplate(input: {
  fullName: string;
  username: string;
  email: string;
  role: "manager" | "client";
  appUrl?: string;
}): { subject: string; html: string; text: string } {
  const isManager = input.role === "manager";
  const appName = isManager ? "OkClient Manager" : "Ok Client Chat";
  const safeName = escapeHtml(input.fullName || input.username);
  const safeUsername = escapeHtml(input.username);
  const safeEmail = escapeHtml(input.email);
  const cleanUrl = (input.appUrl || "").trim();
  const actionUrl = cleanUrl
    ? isManager
      ? `${cleanUrl.replace(/\/+$/, "")}/dashboard`
      : cleanUrl.replace(/\/+$/, "")
    : "";

  const nextSteps = isManager
    ? [
        "Apri la Dashboard per monitorare clienti, bozze e approvazioni in tempo reale.",
        "Aggiungi i tuoi clienti e condividi i link rapidi oppure scrivi direttamente in Chat.",
        "Organizza i post nel Calendario e attiva lo sblocco biometrico se usi l'app Android.",
      ]
    : [
        "Apri la Chat per comunicare direttamente con la tua attività o il tuo Social Media Manager.",
        "Invia foto, documenti o note vocali e ricevi notifiche sui nuovi contenuti.",
        "Gestisci profilo, verifica numero e sicurezza (inclusa la biometria Android) dalle Impostazioni.",
      ];

  const subject = `Benvenuto in ${appName} — il tuo account è attivo`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Ciao <strong style="color:#0f172a;">${safeName}</strong>,</p>
    <p style="margin:0 0 6px;">
      la registrazione del tuo account <strong style="color:#0f172a;">${escapeHtml(appName)}</strong> è completata. Qui trovi il riepilogo del tuo accesso:
    </p>

    ${renderKeyValueRows([
      { label: "Username", valueHtml: `@${safeUsername}` },
      { label: "Email", valueHtml: safeEmail },
      { label: "Area account", valueHtml: escapeHtml(appName) },
    ])}

    <p style="margin:0 0 16px;font-size:13.5px;line-height:1.6;color:#475569;">
      <strong style="color:#0f172a;">Sicurezza:</strong> questa email non contiene la tua password. Puoi accedere usando la tua email oppure <strong style="color:#0f172a;">@${safeUsername}</strong> insieme alla password scelta in fase di registrazione.
    </p>

    <p style="margin:18px 0 8px;font-size:14px;font-weight:600;color:#0f172a;">Da dove iniziare</p>
    <ul style="margin:0 0 20px;padding-left:18px;font-size:14px;line-height:1.65;color:#334155;">
      ${nextSteps.map((s) => `<li style="margin:0 0 6px;">${escapeHtml(s)}</li>`).join("")}
    </ul>

    ${actionUrl ? renderPrimaryButton(actionUrl, `Apri ${appName}`) : ""}
  `;

  const html = wrapOkClientEmailLayout({
    brandLabel: appName,
    title: `Benvenuto in ${appName}`,
    preheader: `Il tuo account ${appName} (@${input.username}) è attivo.`,
    bodyHtml,
    accent: isManager ? "manager" : "chat",
    iconUrl: resolveBrandIconUrl(cleanUrl, input.role),
    footerNote:
      "Se non hai creato tu questo account, scrivici subito rispondendo a teamokclient@gmail.com.",
  });

  const text = [
    `Ciao ${input.fullName || input.username},`,
    "",
    `La registrazione del tuo account ${appName} è completata.`,
    `Username: @${input.username}`,
    `Email: ${input.email}`,
    `Area account: ${appName}`,
    "",
    `Sicurezza: questa email non contiene la tua password. Puoi accedere con la tua email o @${input.username} e la password scelta durante la registrazione.`,
    "",
    "Da dove iniziare:",
    ...nextSteps.map((s) => `- ${s}`),
    ...(actionUrl ? ["", `Apri ${appName}: ${actionUrl}`] : []),
    "",
    "Se non hai creato tu questo account, contattaci subito rispondendo a teamokclient@gmail.com.",
    "",
    `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPasswordResetEmailTemplate(input: {
  fullName: string;
  username: string;
  code: string;
  expiresMinutes: number;
  resetUrl?: string;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(input.fullName || input.username);
  const safeUsername = escapeHtml(input.username);
  const safeCode = escapeHtml(input.code);
  const cleanResetUrl = (input.resetUrl || "").trim();

  const subject = `[OkClient] Codice monouso di recupero password (valido ${input.expiresMinutes} min)`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Ciao <strong style="color:#0f172a;">${safeName}</strong> (@${safeUsername}),</p>
    <p style="margin:0 0 6px;">
      abbiamo ricevuto una richiesta di recupero password per il tuo account OkClient. Inserisci questo codice monouso entro <strong style="color:#0f172a;">${input.expiresMinutes} minuti</strong>:
    </p>

    <div style="margin:22px 0;padding:20px 0;border-top:1px solid #edf2f6;border-bottom:1px solid #edf2f6;text-align:center;">
      <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.2em;color:#0f172a;">
        ${safeCode}
      </div>
      <p style="margin:10px 0 0;font-size:12.5px;color:#64748b;">
        Codice monouso &middot; Valido ${input.expiresMinutes} minuti &middot; Massimo 5 tentativi
      </p>
    </div>

    ${
      cleanResetUrl
        ? `${renderPrimaryButton(cleanResetUrl, "Reimposta password")}
           <p style="margin:-8px 0 18px;font-size:12.5px;line-height:1.5;color:#64748b;word-break:break-all;">
             Se il pulsante non si apre, copia questo link nel browser: <a href="${escapeHtml(cleanResetUrl)}" style="color:#0369a1;text-decoration:underline;">${escapeHtml(cleanResetUrl)}</a>
           </p>`
        : ""
    }

    <p style="margin:0;font-size:13.5px;line-height:1.6;color:#475569;">
      <strong style="color:#0f172a;">Sicurezza:</strong> non condividere mai questo codice con nessuno. Se non hai richiesto tu il recupero password, puoi ignorare questa email: la tua password attuale resterà invariata.
    </p>
  `;

  const html = wrapOkClientEmailLayout({
    brandLabel: "OkClient",
    title: "Recupero password",
    preheader: `Codice monouso ${input.code} valido per ${input.expiresMinutes} minuti.`,
    bodyHtml,
    accent: "manager",
    iconUrl: resolveBrandIconUrl(cleanResetUrl),
    footerNote: `Inviato da ${DEFAULT_EMAIL_FROM}. Dopo il cambio password tutte le altre sessioni attive verranno revocate automaticamente.`,
  });

  const text = [
    `Ciao ${input.fullName || input.username} (@${input.username}),`,
    "",
    `Usa questo codice monouso entro ${input.expiresMinutes} minuti per reimpostare la password del tuo account OkClient (massimo 5 tentativi):`,
    "",
    `CODICE: ${input.code}`,
    ...(cleanResetUrl ? ["", `Link diretto: ${cleanResetUrl}`] : []),
    "",
    "Non condividere mai questo codice. Se non hai richiesto tu il recupero, ignora questa email: la tua password resterà invariata.",
    "Dopo il cambio password tutte le altre sessioni attive verranno revocate automaticamente.",
    "",
    `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildUsernameRecoveryEmailTemplate(input: {
  fullName: string;
  username: string;
  email: string;
  role: "manager" | "client";
  loginUrl?: string;
}): { subject: string; html: string; text: string } {
  const isManager = input.role === "manager";
  const appName = isManager ? "OkClient Manager" : "Ok Client Chat";
  const safeName = escapeHtml(input.fullName || input.username);
  const safeUsername = escapeHtml(input.username);
  const safeEmail = escapeHtml(input.email);
  const cleanLoginUrl = (input.loginUrl || "").trim();

  const subject = "[OkClient] Promemoria username del tuo account";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Ciao <strong style="color:#0f172a;">${safeName}</strong>,</p>
    <p style="margin:0 0 6px;">
      ecco le credenziali pubbliche associate al tuo account <strong style="color:#0f172a;">${escapeHtml(appName)}</strong>:
    </p>

    ${renderKeyValueRows([
      {
        label: "Username",
        valueHtml: `<span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace;color:#0369a1;">@${safeUsername}</span>`,
      },
      { label: "Email di accesso", valueHtml: safeEmail },
    ])}

    ${cleanLoginUrl ? renderPrimaryButton(cleanLoginUrl, `Accedi a ${appName}`) : ""}

    <p style="margin:0;font-size:13.5px;line-height:1.6;color:#475569;">
      Per sicurezza la password non viene mai inviata via email. Se non la ricordi, usa <strong style="color:#0f172a;">Recupera password</strong> nella schermata di accesso.
    </p>
  `;

  const html = wrapOkClientEmailLayout({
    brandLabel: appName,
    title: "Promemoria username",
    preheader: `Il tuo username ${appName} è @${input.username}.`,
    bodyHtml,
    accent: isManager ? "manager" : "chat",
    iconUrl: resolveBrandIconUrl(cleanLoginUrl, input.role),
    footerNote:
      "Se non hai richiesto tu questo promemoria, puoi ignorare questa email in sicurezza.",
  });

  const text = [
    `Ciao ${input.fullName || input.username},`,
    "",
    `Lo username associato al tuo account ${appName} è: @${input.username}`,
    `Email di accesso: ${input.email}`,
    ...(cleanLoginUrl ? ["", `Accedi qui: ${cleanLoginUrl}`] : []),
    "",
    "Per sicurezza la password non viene mai inviata via email. Se non la ricordi, usa la funzione Recupera password nella schermata di accesso.",
    "Se non hai richiesto tu questo promemoria, ignora questa email.",
    "",
    `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPhoneVerificationEmailTemplate(input: {
  fullName: string;
  phone: string;
  code: string;
  expiresMinutes: number;
}): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(input.fullName);
  const safePhone = escapeHtml(input.phone);
  const safeCode = escapeHtml(input.code);

  const subject = `[OkClient] Codice verifica numero di telefono (valido ${input.expiresMinutes} min)`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Ciao <strong style="color:#0f172a;">${safeName}</strong>,</p>
    <p style="margin:0 0 6px;">
      inserisci questo codice a 6 cifre entro <strong style="color:#0f172a;">${input.expiresMinutes} minuti</strong> per confermare il numero <strong style="color:#0f172a;">${safePhone}</strong> sul tuo account OkClient:
    </p>

    <div style="margin:22px 0;padding:20px 0;border-top:1px solid #edf2f6;border-bottom:1px solid #edf2f6;text-align:center;">
      <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:0.22em;color:#0f172a;">
        ${safeCode}
      </div>
      <p style="margin:10px 0 0;font-size:12.5px;color:#64748b;">
        Valido per ${input.expiresMinutes} minuti
      </p>
    </div>

    <p style="margin:0;font-size:13px;line-height:1.6;color:#64748b;">
      Il codice viene recapitato sulla tua email account perché non è configurato un provider SMS esterno. Se non hai avviato tu questa verifica, ignora il messaggio.
    </p>
  `;

  const html = wrapOkClientEmailLayout({
    brandLabel: "OkClient",
    title: "Conferma numero di telefono",
    preheader: `Codice di verifica ${input.code} valido per ${input.expiresMinutes} minuti.`,
    bodyHtml,
    accent: "manager",
    iconUrl: DEFAULT_MANAGER_ICON_URL,
  });

  const text = [
    `Ciao ${input.fullName},`,
    "",
    `Codice a 6 cifre per verificare il numero ${input.phone} (valido ${input.expiresMinutes} minuti): ${input.code}`,
    "",
    "Nota: recapitato via email account perché non è configurato un provider SMS esterno.",
    "",
    `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildAccountBlockedAlertTemplate(input: {
  username: string;
  email: string;
  role: "manager" | "client";
  blockedAt: string;
  reason: string;
}): { subject: string; html: string; text: string } {
  const subject = `[OkClient Sicurezza] Account bloccato: @${input.username}`;

  const bodyHtml = `
    <p style="margin:0 0 6px;">
      È stato attivato il blocco di sicurezza automatico su un account OkClient. Di seguito i dettagli dell'evento:
    </p>

    ${renderKeyValueRows([
      { label: "Username", valueHtml: `@${escapeHtml(input.username)}` },
      { label: "Email", valueHtml: escapeHtml(input.email || "n/d") },
      { label: "Ruolo", valueHtml: escapeHtml(input.role) },
      { label: "Data/Ora (UTC)", valueHtml: escapeHtml(input.blockedAt) },
      {
        label: "Motivo",
        valueHtml: `<span style="color:#991b1b;">${escapeHtml(input.reason)}</span>`,
      },
    ])}

    <p style="margin:0;font-size:13.5px;line-height:1.6;color:#475569;">
      Nessuna credenziale o dato sensibile è incluso in questa notifica. L'account potrà essere sbloccato completando la procedura di recupero password.
    </p>
  `;

  const html = wrapOkClientEmailLayout({
    brandLabel: "OkClient Sicurezza",
    title: "Account bloccato per sicurezza",
    preheader: `Blocco automatico attivato sull'account @${input.username}.`,
    bodyHtml,
    accent: "security",
    iconUrl: resolveBrandIconUrl(undefined, input.role),
  });

  const text = [
    "Account bloccato per sicurezza su OkClient:",
    `Username: @${input.username}`,
    `Email: ${input.email || "n/d"}`,
    `Ruolo: ${input.role}`,
    `Data/Ora (UTC): ${input.blockedAt}`,
    `Motivo: ${input.reason}`,
    "",
    "Nessuna credenziale o segreto è incluso in questa notifica. L'account potrà essere sbloccato completando il recupero password.",
    "",
    `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildPostsReminderEmailTemplate(input: {
  clientName: string;
  pendingCount: number;
  reviewUrl: string;
  lang: "it" | "en";
}): { subject: string; html: string; text: string } {
  const isEn = input.lang === "en";
  const count = input.pendingCount;
  const safeName = escapeHtml(input.clientName);

  const subject = isEn
    ? `[OkClient] Reminder: ${count} ${count === 1 ? "post" : "posts"} awaiting approval`
    : `[OkClient] Promemoria: ${count} post in attesa di approvazione`;

  const bodyHtml = isEn
    ? `
      <p style="margin:0 0 14px;">Hi <strong style="color:#0f172a;">${safeName}</strong>,</p>
      <p style="margin:0 0 6px;">
        you have <strong style="color:#0f172a;">${count}</strong> ${count === 1 ? "post" : "posts"} awaiting your review on OkClient.
      </p>
      ${renderPrimaryButton(input.reviewUrl, "Review posts now")}
    `
    : `
      <p style="margin:0 0 14px;">Ciao <strong style="color:#0f172a;">${safeName}</strong>,</p>
      <p style="margin:0 0 6px;">
        ci sono <strong style="color:#0f172a;">${count}</strong> post in attesa della tua approvazione su OkClient.
      </p>
      ${renderPrimaryButton(input.reviewUrl, "Revisiona i post ora")}
    `;

  const html = wrapOkClientEmailLayout({
    brandLabel: "OkClient",
    title: isEn ? "Posts awaiting your approval" : "Post in attesa di approvazione",
    preheader: isEn
      ? `${count} ${count === 1 ? "post" : "posts"} waiting for your review.`
      : `${count} post in attesa della tua revisione su OkClient.`,
    bodyHtml,
    accent: "manager",
    iconUrl: resolveBrandIconUrl(input.reviewUrl, "manager"),
  });

  const text = isEn
    ? [
        `Hi ${input.clientName},`,
        "",
        `You have ${count} ${count === 1 ? "post" : "posts"} awaiting your review on OkClient.`,
        "",
        `Review posts here: ${input.reviewUrl}`,
        "",
        `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
      ].join("\n")
    : [
        `Ciao ${input.clientName},`,
        "",
        `Ci sono ${count} post in attesa della tua approvazione su OkClient.`,
        "",
        `Revisiona i post qui: ${input.reviewUrl}`,
        "",
        `OkClient Team — ${DEFAULT_EMAIL_REPLY_TO}`,
      ].join("\n");

  return { subject, html, text };
}
