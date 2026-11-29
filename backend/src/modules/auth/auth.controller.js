import { AppError } from '../../shared/errors/app-error.js';
import { ok, created, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { randomToken } from '../../shared/utils/crypto.js';
import { setSessionCookie, clearSessionCookie, setCsrfCookie, clearCsrfCookie } from '../../shared/utils/cookies.js';
import { security } from '../../config/security.js';
import { env } from '../../config/env.js';
import { authService } from './auth.service.js';

function reqMeta(req) {
  return { requestId: req.requestId, ip: req.ip, userAgent: req.get('user-agent') };
}

function sessionMaxAgeMs(req) {
  const abs = req.session?.absoluteExpiresAt ? new Date(req.session.absoluteExpiresAt).getTime() : Date.now() + security.session.absoluteDays * 24 * 3600 * 1000;
  return Math.max(0, abs - Date.now());
}

export const authController = {
  async csrf(req, res) {
    const csrfToken = req.csrfToken || randomToken(32);
    const maxAge = req.session ? sessionMaxAgeMs(req) : 2 * 3600 * 1000;
    setCsrfCookie(res, csrfToken, maxAge);
    await authService.ensureCsrfHash(req.session, csrfToken);
    return ok(res, { csrfToken }, withRequestMeta(req));
  },

  async register(req, res) {
    const result = await authService.register(req.body, reqMeta(req));
    const data = { user: result.user, emailVerificationSent: result.emailVerificationSent };
    if (result._devToken) data.devVerificationToken = result._devToken;
    return created(res, data, withRequestMeta(req));
  },

  async verifyEmail(req, res) {
    const body = { ...req.body };
    if (!body.code && body.token && /^\d{6}$/.test(body.token)) body.code = body.token;
    const data = await authService.verifyEmail(body, reqMeta(req));
    return ok(res, data, withRequestMeta(req));
  },

  async resendVerification(req, res) {
    const { _devToken, ...data } = await authService.resendVerification(req.body, reqMeta(req));
    if (_devToken) data.devToken = _devToken;
    return ok(res, data, withRequestMeta(req));
  },

  async login(req, res) {
    const { sessionDto, sessionToken, csrfToken, session } = await authService.login(req.body, reqMeta(req));
    const maxAge = Math.max(0, new Date(session.absolute_expires_at).getTime() - Date.now());
    setSessionCookie(res, sessionToken, maxAge);
    setCsrfCookie(res, csrfToken, maxAge);
    return ok(res, sessionDto, withRequestMeta(req));
  },

  async logout(req, res) {
    if (req.session) await authService.logout(req.session);
    clearSessionCookie(res);
    clearCsrfCookie(res);
    return noContent(res);
  },

  async logoutAll(req, res) {
    if (!req.user) throw new AppError('UNAUTHENTICATED');
    await authService.logoutAll(req.user, req.body.password);
    clearSessionCookie(res);
    clearCsrfCookie(res);
    return noContent(res);
  },

  async forgotPassword(req, res) {
    const { _devToken, ...data } = await authService.forgotPassword(req.body, reqMeta(req));
    if (_devToken) data.devToken = _devToken;
    return ok(res, data, withRequestMeta(req));
  },

  async resetPassword(req, res) {
    const data = await authService.resetPassword(req.body, reqMeta(req));
    return ok(res, data, withRequestMeta(req));
  },

  async session(req, res) {
    if (!req.user || !req.session) throw new AppError('UNAUTHENTICATED');
    const csrfToken = req.csrfToken || randomToken(32);
    await authService.ensureCsrfHash(req.session, csrfToken);
    setCsrfCookie(res, csrfToken, sessionMaxAgeMs(req));
    const dto = await authService.getSessionDtoForRequest({ ...req, csrfToken });
    return ok(res, dto, withRequestMeta(req));
  },
};
