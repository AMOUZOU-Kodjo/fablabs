import { env } from '../../config/env.js';

const COPY = {
  fr: {
    verification: {
      subject: 'Vérifiez votre adresse e-mail',
      intro: 'Confirmez votre adresse e-mail pour activer votre compte Archives des FabLabs au Togo.',
      action: 'Vérifier mon adresse',
      footer: 'Ce lien expire dans 48 heures.',
    },
    passwordReset: {
      subject: 'Réinitialiser votre mot de passe',
      intro: 'Utilisez le lien ci-dessous pour choisir un nouveau mot de passe.',
      action: 'Réinitialiser mon mot de passe',
      footer: 'Ce lien expire dans une heure. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.',
    },
  },
  en: {
    verification: {
      subject: 'Verify your email address',
      intro: 'Confirm your email address to activate your Archives des FabLabs au Togo account.',
      action: 'Verify my address',
      footer: 'This link expires in 48 hours.',
    },
    passwordReset: {
      subject: 'Reset your password',
      intro: 'Use the link below to choose a new password.',
      action: 'Reset my password',
      footer: 'This link expires in one hour. If you did not request it, ignore this email.',
    },
  },
};

function buildUrl(path, token) {
  const base = (env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
  return `${base}${path}?token=${encodeURIComponent(token)}`;
}

function render({ to, subject, intro, action, footer }, path, token) {
  const url = buildUrl(path, token);
  return {
    to,
    subject,
    url,
    text: `${intro}\\n\\n${url}\\n\\n${footer}`,
    html: `<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;line-height:1.5;color:#0f172a"><h1>${subject}</h1><p>${intro}</p><p><a href="${url}" style="background:#2563eb;color:#fff;padding:10px 16px;text-decoration:none;border-radius:6px;display:inline-block">${action}</a></p><p>${footer}</p><p style="color:#64748b;font-size:12px">${url}</p></body></html>`,
  };
}

export function buildVerificationEmail({ to, lang, code }) {
  const copy = COPY[lang] || COPY.fr;
  const subject = copy.verification.subject;
  const intro = copy.verification.intro;
  const footer = copy.verification.footer;
  return {
    to,
    subject,
    text: `${intro}\\n\\nCode: ${code}\\n\\n${footer}`,
    html: `<!doctype html><html lang="fr"><body style="font-family:Arial,sans-serif;line-height:1.5;color:#0f172a"><h1>${subject}</h1><p>${intro}</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>${footer}</p></body></html>`,
  };
}

export function buildPasswordResetEmail({ to, lang, token }) {
  const copy = COPY[lang] || COPY.fr;
  return render({ to, ...copy.passwordReset }, '/reinitialisation', token);
}
