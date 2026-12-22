/**
 * Italian (+39) phone normalization & WhatsApp review URL builder.
 * Pure client/server utility with zero runtime dependencies.
 */

const E164_REGEX = /^\+[1-9]\d{7,14}$/;
const WA_DIGITS_REGEX = /^[1-9]\d{7,14}$/;

/**
 * Normalizes a client phone number, defaulting Italian numbers to +39 E.164.
 * Examples:
 *  - "347 123 4567"       -> "+393471234567"
 *  - "39 347 123 4567"    -> "+393471234567"
 *  - "+39 347-123-4567"   -> "+393471234567"
 *  - "0039 347 123 4567"  -> "+393471234567"
 *  - "02 1234 5678"       -> "+390212345678"
 *  - "+44 7700 900123"    -> "+447700900123"
 */
export function normalizeItalianPhone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  let cleaned = trimmed.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("00")) {
    cleaned = `+${cleaned.slice(2)}`;
  }

  const hasPlus = cleaned.startsWith("+");
  const digits = cleaned.replace(/\D/g, "");
  if (!digits) return "";

  if (hasPlus) {
    return `+${digits}`;
  }

  // Italian mobile without prefix (9-10 digits starting with 3)
  if (/^3\d{8,9}$/.test(digits)) {
    return `+39${digits}`;
  }
  // Italian mobile with 39 prefix without '+'
  if (/^393\d{8,9}$/.test(digits)) {
    return `+${digits}`;
  }
  // Italian landline without prefix (6-11 digits starting with 0)
  if (/^0\d{5,10}$/.test(digits)) {
    return `+39${digits}`;
  }
  // Italian landline with 39 prefix without '+'
  if (/^390\d{5,10}$/.test(digits)) {
    return `+${digits}`;
  }
  // Already starts with 39 + plausible length
  if (/^39\d{6,11}$/.test(digits)) {
    return `+${digits}`;
  }
  // Default local Italian number
  if (/^\d{6,11}$/.test(digits)) {
    return `+39${digits}`;
  }
  return `+${digits}`;
}

export function isValidNormalizedPhone(normalized: string): boolean {
  return E164_REGEX.test(normalized);
}

/**
 * Returns WhatsApp-compatible international digits without leading '+' (e.g. "393471234567").
 * Returns empty string if the input cannot produce a valid phone number.
 */
export function toWhatsAppDigits(raw: string): string {
  const normalized = normalizeItalianPhone(raw);
  if (!isValidNormalizedPhone(normalized)) return "";
  const digits = normalized.slice(1);
  return WA_DIGITS_REGEX.test(digits) ? digits : "";
}

export function buildWhatsAppReviewMessage(params: {
  clientName: string;
  postTitle?: string;
  platformLabel?: string;
  reviewUrl: string;
  approvalEnabled?: boolean;
}): string {
  const safeName = params.clientName.trim() || "Cliente";
  const safeTitle = params.postTitle?.trim();
  const safePlatform = params.platformLabel?.trim();
  const postDesc = safeTitle
    ? safePlatform
      ? `"${safeTitle}" (${safePlatform})`
      : `"${safeTitle}"`
    : safePlatform
      ? `per ${safePlatform}`
      : "in bozza";
  const approvalEnabled = params.approvalEnabled !== false;

  return [
    `Ciao ${safeName}!`,
    approvalEnabled
      ? `Ti invio l'anteprima del post ${postDesc} per la tua revisione.`
      : `Ti invio l'anteprima del post ${postDesc}.`,
    approvalEnabled
      ? `Puoi approvarlo, rifiutarlo o chiedere modifiche direttamente qui:`
      : `Puoi visualizzare l'anteprima completa direttamente qui:`,
    params.reviewUrl,
  ].join("\n");
}

export function buildWhatsAppReviewUrl(params: {
  phone: string;
  clientName: string;
  postTitle?: string;
  platformLabel?: string;
  reviewUrl: string;
  approvalEnabled?: boolean;
}): string {
  const digits = toWhatsAppDigits(params.phone);
  if (!digits) return "";
  const text = buildWhatsAppReviewMessage(params);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
