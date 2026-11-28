import { security } from '../../config/security.js';
import { authService } from '../../modules/auth/auth.service.js';
import { randomToken } from '../../shared/utils/crypto.js';
import { setCsrfCookie } from '../../shared/utils/cookies.js';

export async function sessionMiddleware(req, res, next) {
  try {
    const token = req.cookies?.[security.session.cookieName];
    if (!token) return next();
    const row = await authService.getSession(token);
    if (!row) return next();
    if (row.user_status === 'suspended') {
      req.userSuspended = true;
    }
    req.session = { id: row.id, userId: row.user_id, csrf_token_hash: row.csrf_token_hash, expiresAt: row.expires_at, absoluteExpiresAt: row.absolute_expires_at };
    req.user = {
      id: row.user_id,
      email: row.email,
      email_verified_at: row.email_verified_at,
      status: row.user_status,
      preferred_lang: row.preferred_lang,
      display_name: row.display_name,
      bio: row.bio,
      avatar_url: row.avatar_url,
      locale: row.locale,
      public_profile: row.public_profile,
    };
    let csrfToken = req.cookies?.[security.session.csrfCookieName];
    if (!csrfToken) {
      csrfToken = randomToken(32);
      setCsrfCookie(res, csrfToken, Math.max(0, new Date(row.absolute_expires_at).getTime() - Date.now()));
    }
    req.csrfToken = csrfToken;
    await authService.ensureCsrfHash(req.session, csrfToken);
    next();
  } catch (e) { next(e); }
}
