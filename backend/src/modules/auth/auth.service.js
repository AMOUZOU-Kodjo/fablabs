import { env } from '../../config/env.js';
import { security } from '../../config/security.js';
import { withTransaction } from '../../db/transaction.js';
import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';
import { hashPassword, verifyPassword, randomToken, sha256, randomCode, hmacSha256 } from '../../shared/utils/crypto.js';
import { authRepository } from './auth.repository.js';
import { emailService } from '../email/email.service.js';

function userDto(u) {
  return {
    id: u.id,
    email: u.email,
    emailVerified: !!u.email_verified_at,
    status: u.status,
    preferredLang: u.preferred_lang,
    profile: {
      displayName: u.display_name ?? null,
      bio: u.bio ?? null,
      avatarUrl: u.avatar_url ?? null,
      locale: u.locale ?? u.preferred_lang,
      publicProfile: !!u.public_profile,
    },
  };
}

function sessionExpiry() {
  const now = Date.now();
  return {
    expiresAt: new Date(now + security.session.rollingDays * 24 * 3600 * 1000),
    absoluteExpiresAt: new Date(now + security.session.absoluteDays * 24 * 3600 * 1000),
  };
}

export const authService = {
  async ensureCsrfHash(session, csrfToken) {
    if (!session || !csrfToken) return;
    const hash = sha256(csrfToken);
    if (session.csrf_token_hash === hash) return;
    await pool.query('UPDATE sessions SET csrf_token_hash=$2 WHERE id=$1', [session.id, hash]);
    session.csrf_token_hash = hash;
  },

  async register({ email, password, displayName, lang = 'fr' }, reqMeta) {
    return withTransaction(async (client) => {
      const existing = await authRepository.findUserByEmail(client, email);
      if (existing) throw new AppError('EMAIL_TAKEN');
      const passwordHash = await hashPassword(password);
       const user = await authRepository.createUser(client, { email, passwordHash, preferredLang: lang, displayName });
      const code = randomCode(6);
      const codeHash = hmacSha256(code, env.SESSION_COOKIE_SECRET);
      await authRepository.insertAuthToken(client, {
        userId: user.id,
        purpose: 'email_verification',
        tokenHash: codeHash,
        expiresAt: new Date(Date.now() + 48 * 3600 * 1000),
        requestedIp: reqMeta.ip,
      });
      await emailService.queueVerificationEmail(client, user, code);
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent)
         VALUES ($1,'auth.register','user',$2,'success',$3,$4,$5)`,
        [user.id, user.id, reqMeta.requestId, reqMeta.ip, reqMeta.userAgent]
      );
      return { user: userDto(user), emailVerificationSent: true, _devToken: env.NODE_ENV === 'development' ? code : undefined };
    });
  },

  async verifyEmail({ email, code, token }, reqMeta) {
    const MAX_ATTEMPTS = 5;
    return withTransaction(async (client) => {
      let user = null;
      let tokens = [];
      if (email) {
        user = await authRepository.findUserByEmail(client, email);
        if (!user) throw new AppError('TOKEN_INVALID');
        tokens = await authRepository.findPendingVerificationTokens(client, user.id);
      } else if (token) {
        // legacy token-only contract: resolve by token hash across pending verification tokens
        const tokenHash = hmacSha256(token, env.SESSION_COOKIE_SECRET);
        const { rows } = await client.query(
          `SELECT t.*, u.*,
                  u.id AS user_id_real, t.id AS token_id_real, t.attempts AS token_attempts, t.token_hash AS token_hash_real
           FROM auth_tokens t JOIN users u ON u.id=t.user_id
           WHERE t.purpose='email_verification' AND t.consumed_at IS NULL AND t.expires_at > now() AND t.token_hash=$1
           ORDER BY t.created_at DESC LIMIT 1`,
          [tokenHash]
        );
        if (rows[0]) {
          user = rows[0];
          user.id = rows[0].user_id_real;
          tokens = [{ id: rows[0].token_id_real, attempts: rows[0].token_attempts, token_hash: rows[0].token_hash_real }];
        }
      }
      if (!user) throw new AppError('TOKEN_INVALID');
      if (!tokens.length) tokens = await authRepository.findPendingVerificationTokens(client, user.id);
      if (!tokens.length) throw new AppError('TOKEN_INVALID');
      if (tokens[0].attempts >= MAX_ATTEMPTS) throw new AppError('TOO_MANY_ATTEMPTS');
      const raw = code || token;
      const codeHash = hmacSha256(raw, env.SESSION_COOKIE_SECRET);
      const matched = tokens.find((t) => t.token_hash === codeHash);
      if (!matched) {
        await authRepository.incrementTokenAttempts(client, tokens[0].id);
        throw new AppError('TOKEN_INVALID');
      }
      await authRepository.consumeAuthToken(client, { purpose: 'email_verification', tokenHash: codeHash });
      await authRepository.setEmailVerified(client, user.id);
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent)
         VALUES ($1::uuid,'auth.verify_email','user',$2::varchar,'success',$3,$4,$5)`,
        [user.id, user.id, reqMeta.requestId, reqMeta.ip, reqMeta.userAgent]
      );
      return { verified: true };
    });
  },

  async resendVerification({ email }, reqMeta) {
    return withTransaction(async (client) => {
      const user = await authRepository.findUserByEmail(client, email);
      let devToken;
       if (user && !user.email_verified_at) {
         const code = randomCode(6);
         const codeHash = hmacSha256(code, env.SESSION_COOKIE_SECRET);
         await authRepository.insertAuthToken(client, {
           userId: user.id, purpose: 'email_verification', tokenHash: codeHash,
           expiresAt: new Date(Date.now() + 48 * 3600 * 1000), requestedIp: reqMeta.ip,
         });
         await emailService.queueVerificationEmail(client, user, code);
         if (env.NODE_ENV === 'development') devToken = code;
       }
      return {
        message: 'Si un compte correspond, un e-mail de vérification a été envoyé.',
        _devToken: devToken,
      };
    });
  },

  async login({ email, password }, reqMeta) {
    return withTransaction(async (client) => {
      const user = await authRepository.findUserByEmail(client, email);
      if (!user) throw new AppError('AUTH_INVALID_CREDENTIALS');
      const ok = await verifyPassword(user.password_hash, password);
      if (!ok) throw new AppError('AUTH_INVALID_CREDENTIALS');
      if (user.status === 'suspended') throw new AppError('ACCOUNT_SUSPENDED');
      if (!user.email_verified_at) throw new AppError('AUTH_EMAIL_NOT_VERIFIED');
      const sessionToken = randomToken(32);
      const csrfToken = randomToken(32);
      const { expiresAt, absoluteExpiresAt } = sessionExpiry();
      const session = await authRepository.createSession(client, {
        userId: user.id, tokenHash: sha256(sessionToken), csrfTokenHash: sha256(csrfToken),
        ip: reqMeta.ip, userAgent: reqMeta.userAgent, expiresAt, absoluteExpiresAt,
      });
      await authRepository.updateLastLogin(client, user.id);
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent)
         VALUES ($1::uuid,'auth.login','user',$2::varchar,'success',$3,$4,$5)`,
        [user.id, user.id, reqMeta.requestId, reqMeta.ip, reqMeta.userAgent]
      );
      const sessionDto = await this.buildSessionDto(client, user.id, csrfToken);
      return { sessionDto, sessionToken, csrfToken, session };
    });
  },

  async logout(session) {
    return withTransaction(async (client) => {
      await authRepository.revokeSession(client, session.id, 'logout');
    });
  },

  async logoutAll(user, password) {
    return withTransaction(async (client) => {
      const full = await authRepository.findUserByEmail(client, user.email);
      const ok = await verifyPassword(full.password_hash, password);
      if (!ok) throw new AppError('AUTH_INVALID_CREDENTIALS');
      await authRepository.revokeUserSessions(client, user.id, 'logout');
    });
  },

  async forgotPassword({ email }, reqMeta) {
    return withTransaction(async (client) => {
      const user = await authRepository.findUserByEmail(client, email);
      let devToken;
      if (user) {
        const token = randomToken(32);
        await authRepository.insertAuthToken(client, {
          userId: user.id, purpose: 'password_reset', tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + 3600 * 1000), requestedIp: reqMeta.ip,
        });
        await emailService.queuePasswordResetEmail(client, user, token);
        if (env.NODE_ENV === 'development') devToken = token;
      }
      return {
        message: 'Si un compte correspond, un e-mail de réinitialisation a été envoyé.',
        _devToken: devToken,
      };
    });
  },

  async resetPassword({ token, newPassword }, reqMeta) {
    return withTransaction(async (client) => {
      const consumed = await authRepository.consumeAuthToken(client, { purpose: 'password_reset', tokenHash: sha256(token) });
      if (!consumed) {
        const { rows } = await client.query(`SELECT expires_at FROM auth_tokens WHERE token_hash=$1 AND purpose='password_reset'`, [sha256(token)]);
        if (rows[0] && new Date(rows[0].expires_at) < new Date()) throw new AppError('TOKEN_EXPIRED');
        throw new AppError('TOKEN_INVALID');
      }
      const passwordHash = await hashPassword(newPassword);
      await authRepository.updatePassword(client, consumed.user_id, passwordHash);
      await authRepository.revokeUserSessions(client, consumed.user_id, 'password_change');
      await client.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent)
         VALUES ($1::uuid,'auth.reset_password','user',$2::varchar,'success',$3,$4,$5)`,
        [consumed.user_id, consumed.user_id, reqMeta.requestId, reqMeta.ip, reqMeta.userAgent]
      );
      return { message: 'Mot de passe réinitialisé.' };
    });
  },

  async getSession(sessionToken) {
    const tokenHash = sha256(sessionToken);
    const client = await pool.connect();
    try {
      const row = await authRepository.findSessionByTokenHash(client, tokenHash);
      if (!row) return null;
      // rolling expiry
      const { expiresAt, absoluteExpiresAt } = sessionExpiry();
      const newExpires = new Date(Math.min(expiresAt.getTime(), new Date(row.absolute_expires_at).getTime()));
      await authRepository.touchSession(client, row.id, newExpires);
      return row;
    } finally {
      client.release();
    }
  },

  async buildSessionDto(client, userId, csrfToken) {
    const user = await authRepository.findUserById(client, userId);
    const roles = await authRepository.getUserRoles(client, userId);
    const permissions = await authRepository.getEffectivePermissions(client, userId);
    const organizations = await authRepository.getUserOrganizations(client, userId);
    return {
      authenticated: true,
      user: userDto(user),
      roles,
      permissions,
      organizations,
      csrfToken,
    };
  },

  async getSessionDtoForRequest(req) {
    const client = await pool.connect();
    try {
      const csrfToken = req.csrfToken || randomToken(32);
      await this.ensureCsrfHash(req.session, csrfToken);
      const dto = await this.buildSessionDto(client, req.user.id, csrfToken);
      return dto;
    } finally { client.release(); }
  },

  userDto,
};
