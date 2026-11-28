import { env } from '../../config/env.js';
import { logger } from '../../http/middlewares/logger.js';

export async function sendEmail(message) {
  if (env.EMAIL_PROVIDER === 'resend' && env.EMAIL_API_KEY) {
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
    return;
  }

  logger.warn(
    { to: message.to, subject: message.subject, url: message.url, provider: env.EMAIL_PROVIDER || 'none' },
    'Email delivery unavailable; preview link logged'
  );
}
