import { env } from '../../config/env.js';
import { logger } from '../../http/middlewares/logger.js';

function parseSender(value) {
  const raw = (value || '').trim();
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) return { name: match[1].trim(), email: match[2].trim() };
  return { email: raw };
}

async function sendWithResend(message) {
  const from = env.EMAIL_FROM || 'Kodjo <onboarding@resend.dev>';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.EMAIL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Resend ${response.status}: ${body.slice(0, 500)}`);
  }
  logger.info({ to: message.to, subject: message.subject, provider: 'resend' }, 'Email sent');
}

async function sendWithBrevo(message) {
  const parsed = parseSender(env.EMAIL_FROM);
  if (!parsed.email) return false;
  const sender = parsed.name ? parsed : { email: parsed.email };
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.EMAIL_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender,
      to: [{ email: message.to }],
      subject: message.subject,
      htmlContent: message.html || message.text,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Brevo ${response.status}: ${body.slice(0, 500)}`);
  }
  const body = await response.json().catch(() => ({}));
  logger.info({ to: message.to, subject: message.subject, provider: 'brevo', messageId: body.messageId }, 'Email sent');
  return body.messageId;
}

export async function sendEmail(message) {
  try {
    if (env.EMAIL_PROVIDER === 'brevo' && env.EMAIL_API_KEY) {
      const messageId = await sendWithBrevo(message);
      if (messageId !== false) return messageId;
    }
    if (env.EMAIL_PROVIDER === 'resend' && env.EMAIL_API_KEY) {
      await sendWithResend(message);
      return;
    }
  } catch (error) {
    logger.error({ to: message.to, subject: message.subject, provider: env.EMAIL_PROVIDER || 'none', error: error.message }, 'Email delivery failed');
    throw error;
  }

  logger.warn(
    { to: message.to, subject: message.subject, url: message.url, provider: env.EMAIL_PROVIDER || 'none' },
    'Email delivery unavailable; preview link logged'
  );
}
