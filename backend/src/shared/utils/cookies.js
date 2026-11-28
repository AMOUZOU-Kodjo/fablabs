import { env } from '../../config/env.js';
import { security } from '../../config/security.js';

const sameSite = env.NODE_ENV === 'production' ? 'none' : 'lax';

const base = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite,
  path: '/',
};

export function setSessionCookie(res, token, maxAgeMs) {
  res.cookie(security.session.cookieName, token, { ...base, maxAge: maxAgeMs });
}

export function clearSessionCookie(res) {
  res.clearCookie(security.session.cookieName, { ...base });
}

export function setCsrfCookie(res, token, maxAgeMs) {
  res.cookie(security.session.csrfCookieName, token, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearCsrfCookie(res) {
  res.clearCookie(security.session.csrfCookieName, {
    httpOnly: false,
    secure: env.NODE_ENV === 'production',
    sameSite,
    path: '/',
  });
}
