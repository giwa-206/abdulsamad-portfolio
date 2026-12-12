import emailjs from '@emailjs/browser';

export const DEFAULT_CONTACT_EMAIL_SUBJECT = 'New Portfolio Contact Message';

export interface EmailJsEnvInput {
  VITE_EMAILJS_PUBLIC_KEY?: string;
  VITE_EMAILJS_SERVICE_ID?: string;
  VITE_EMAILJS_TEMPLATE_ID?: string;
}

export interface EmailJsConfig {
  publicKey: string;
  serviceId: string;
  templateId: string;
  configured: boolean;
  missingKeys: Array<
    'VITE_EMAILJS_PUBLIC_KEY' | 'VITE_EMAILJS_SERVICE_ID' | 'VITE_EMAILJS_TEMPLATE_ID'
  >;
}

export interface ContactEmailPayload {
  fullName: string;
  email: string;
  subject?: string;
  message: string;
}

export interface EmailJsSendResponse {
  status: number;
  text: string;
}

export type EmailJsInitFn = (options: { publicKey: string }) => void;

export type EmailJsSendFn = (
  serviceID: string,
  templateID: string,
  templateParams: Record<string, string>,
  options: { publicKey: string },
) => Promise<EmailJsSendResponse>;

export interface ContactEmailSendResult {
  ok: boolean;
  error?: string;
}

let initializedPublicKey: string | null = null;

function isUsableValue(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) return false;
  if (/^(YOUR_|MY_)/i.test(trimmed)) return false;
  return true;
}

function readDefaultEnv(): EmailJsEnvInput {
  try {
    // Direct static property accesses are required for Vite to inject VITE_* variables cleanly.
    return {
      VITE_EMAILJS_PUBLIC_KEY: import.meta.env.VITE_EMAILJS_PUBLIC_KEY,
      VITE_EMAILJS_SERVICE_ID: import.meta.env.VITE_EMAILJS_SERVICE_ID,
      VITE_EMAILJS_TEMPLATE_ID: import.meta.env.VITE_EMAILJS_TEMPLATE_ID,
    };
  } catch {
    return {};
  }
}

export function getEmailJsConfig(env: EmailJsEnvInput = readDefaultEnv()): EmailJsConfig {
  const publicKey = (env.VITE_EMAILJS_PUBLIC_KEY || '').trim();
  const serviceId = (env.VITE_EMAILJS_SERVICE_ID || '').trim();
  const templateId = (env.VITE_EMAILJS_TEMPLATE_ID || '').trim();

  const missingKeys: EmailJsConfig['missingKeys'] = [];
  if (!isUsableValue(publicKey)) missingKeys.push('VITE_EMAILJS_PUBLIC_KEY');
  if (!isUsableValue(serviceId)) missingKeys.push('VITE_EMAILJS_SERVICE_ID');
  if (!isUsableValue(templateId)) missingKeys.push('VITE_EMAILJS_TEMPLATE_ID');

  return {
    publicKey,
    serviceId,
    templateId,
    configured: missingKeys.length === 0,
    missingKeys,
  };
}

export function initializeEmailJs(
  publicKey: string,
  initImpl: EmailJsInitFn = (options) => emailjs.init(options),
): boolean {
  const trimmedKey = publicKey.trim();
  if (!isUsableValue(trimmedKey)) return false;
  if (initializedPublicKey === trimmedKey) return true;

  initImpl({ publicKey: trimmedKey });
  initializedPublicKey = trimmedKey;
  return true;
}

export function resetEmailJsInitForTests(): void {
  initializedPublicKey = null;
}

export function buildEmailJsTemplateParams(
  payload: ContactEmailPayload,
): Record<string, string> {
  const name = payload.fullName.trim();
  const email = payload.email.trim();
  const subject = (payload.subject || '').trim() || DEFAULT_CONTACT_EMAIL_SUBJECT;
  const message = payload.message.trim();

  return {
    from_name: name,
    name,
    from_email: email,
    email,
    reply_to: email,
    subject,
    title: subject,
    message,
  };
}

export async function sendPortfolioContactEmail({
  payload,
  config = getEmailJsConfig(),
  initImpl,
  sendImpl,
}: {
  payload: ContactEmailPayload;
  config?: EmailJsConfig;
  initImpl?: EmailJsInitFn;
  sendImpl?: EmailJsSendFn;
}): Promise<ContactEmailSendResult> {
  if (!config.configured) {
    return {
      ok: false,
      error: `Email delivery via EmailJS is not configured yet (missing ${config.missingKeys.join(', ')}). Please reach out directly via Email or WhatsApp.`,
    };
  }

  initializeEmailJs(config.publicKey, initImpl);

  const templateParams = buildEmailJsTemplateParams(payload);
  const executeSend: EmailJsSendFn =
    sendImpl ??
    ((serviceId, templateId, params, options) =>
      emailjs.send(serviceId, templateId, params, options));

  try {
    const response = await executeSend(config.serviceId, config.templateId, templateParams, {
      publicKey: config.publicKey,
    });

    if (response && response.status === 200) {
      return { ok: true };
    }

    return {
      ok: false,
      error:
        response?.text?.trim() ||
        'EmailJS did not confirm email delivery. Please try again or reach out via Email or WhatsApp.',
    };
  } catch (err) {
    const emailJsError = err as { text?: unknown; message?: unknown } | null;
    const detail =
      typeof emailJsError?.text === 'string' && emailJsError.text.trim().length > 0
        ? emailJsError.text.trim()
        : typeof emailJsError?.message === 'string' && emailJsError.message.trim().length > 0
          ? emailJsError.message.trim()
          : 'Unable to send your message through EmailJS right now. Please try again or reach out via Email or WhatsApp.';

    return {
      ok: false,
      error: detail,
    };
  }
}
