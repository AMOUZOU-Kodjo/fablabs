import { pool } from '../../db/pool.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../shared/errors/app-error.js';
import { hashPassword, verifyPassword } from '../../shared/utils/crypto.js';
import { audit } from '../../shared/utils/audit.js';
import { authRepository } from '../auth/auth.repository.js';

export const meService = {
  async getMe(userId) {
    const client = await pool.connect();
    try {
      const u = await authRepository.findUserById(client, userId);
      if (!u) throw new AppError('NOT_FOUND');
      return authRepositoryLikeDto(u);
    } finally { client.release(); }
  },
  async patchMe(userId, body, meta) {
    return withTransaction(async (client) => {
      const fields = [];
      const values = [userId];
      let i = 2;
      for (const [k, col] of [['displayName','display_name'],['bio','bio'],['locale','locale'],['publicProfile','public_profile']]) {
        if (body[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(body[k]); }
      }
      if (body.avatarFileId !== undefined) {
        // avatar file resolution omitted for now; store null or keep as is. Accept only null.
        fields.push(`avatar_url=$${i++}`); values.push(body.avatarFileId === null ? null : body.avatarFileId);
      }
      if (fields.length) await client.query(`UPDATE profiles SET ${fields.join(', ')}, updated_at=now() WHERE user_id=$1`, values);
      const u = await authRepository.findUserById(client, userId);
      const dto = authRepositoryLikeDto(u);
      await audit({ actorId: userId, action: 'profile.update', entityType: 'user', entityId: userId, requestId: meta?.requestId, ip: meta?.ip, userAgent: meta?.userAgent, details: { fields: Object.keys(body) } });
      return dto;
    });
  },
  async patchLang(userId, lang, meta) {
    return withTransaction(async (client) => {
      await client.query(`UPDATE users SET preferred_lang=$2, updated_at=now() WHERE id=$1`, [userId, lang]);
      await client.query(`UPDATE profiles SET locale=$2, updated_at=now() WHERE user_id=$1`, [userId, lang]);
      await audit({ actorId: userId, action: 'profile.change_lang', entityType: 'user', entityId: userId, requestId: meta?.requestId, ip: meta?.ip, userAgent: meta?.userAgent, details: { lang } });
      return { preferredLang: lang };
    });
  },
  async patchPassword(user, body, meta) {
    return withTransaction(async (client) => {
      const full = await authRepository.findUserByEmail(client, user.email);
      const ok = await verifyPassword(full.password_hash, body.currentPassword);
      if (!ok) throw new AppError('AUTH_INVALID_CREDENTIALS');
      await authRepository.updatePassword(client, user.id, await hashPassword(body.newPassword));
      await authRepository.revokeUserSessions(client, user.id, 'password_change');
      await client.query(`INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, result, request_id, ip, user_agent) VALUES ($1::uuid,'auth.change_password','user',$2::varchar,'success',$3,$4,$5)`, [user.id, user.id, meta.requestId, meta.ip, meta.userAgent]);
    });
  },
  async listSessions(userId, currentSessionId) {
    const client = await pool.connect();
    try {
      const rows = await authRepository.listUserSessions(client, userId);
      return rows.map((r) => ({ id: r.id, ip: r.ip, userAgent: r.user_agent, createdAt: r.created_at, lastSeenAt: r.last_seen_at, expiresAt: r.expires_at, current: r.id === currentSessionId }));
    } finally { client.release(); }
  },
  async revokeSession(userId, sessionId) {
    const client = await pool.connect();
    try { return await authRepository.deleteSessionByIdForUser(client, userId, sessionId); } finally { client.release(); }
  },
  async getNotificationPreferences(userId) {
    const { rows } = await pool.query(`SELECT email_submission_updates, email_moderation_alerts, email_organization_updates FROM notification_preferences WHERE user_id=$1`, [userId]);
    const r = rows[0] || { email_submission_updates: true, email_moderation_alerts: true, email_organization_updates: true };
    const dto = {
      email: {
        submissionUpdates: r.email_submission_updates,
        moderationAlerts: r.email_moderation_alerts,
        organizationUpdates: r.email_organization_updates,
        security: true,
      },
      inApp: {
        submissionUpdates: true,
        moderationAlerts: true,
        organizationUpdates: true,
        security: true,
      },
    };
    // legacy flat fields for existing clients
    return {
      ...dto,
      emailSubmissionUpdates: r.email_submission_updates,
      emailModerationAlerts: r.email_moderation_alerts,
      emailOrganizationUpdates: r.email_organization_updates,
      security: true,
      account: true,
    };
  },
  async patchNotificationPreferences(userId, body) {
    const email = body.email && typeof body.email === 'object' ? body.email : body;
    if (email.security === false || body.security === false || body.account === false) {
      throw new AppError('VALIDATION_ERROR', [{ field: 'email.security', issue: 'cannot_disable_critical_notifications' }]);
    }
    const updates = {
      emailSubmissionUpdates: email.submissionUpdates ?? email.emailSubmissionUpdates ?? body.emailSubmissionUpdates,
      emailModerationAlerts: email.moderationAlerts ?? email.emailModerationAlerts ?? body.emailModerationAlerts,
      emailOrganizationUpdates: email.organizationUpdates ?? email.emailOrganizationUpdates ?? body.emailOrganizationUpdates,
    };
    const fields = []; const values = [userId]; let i = 2;
    for (const [k, col] of [['emailSubmissionUpdates','email_submission_updates'],['emailModerationAlerts','email_moderation_alerts'],['emailOrganizationUpdates','email_organization_updates']]) {
      if (updates[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(updates[k]); }
    }
    if (fields.length) {
      await pool.query(`INSERT INTO notification_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [userId]);
      await pool.query(`UPDATE notification_preferences SET ${fields.join(', ')}, updated_at=now() WHERE user_id=$1`, values);
    }
    return this.getNotificationPreferences(userId);
  },
  async getOrganizations(userId) {
    const client = await pool.connect();
    try { return await authRepository.getUserOrganizations(client, userId); } finally { client.release(); }
  }
};

function authRepositoryLikeDto(u) {
  return {
    id: u.id, email: u.email, emailVerified: !!u.email_verified_at, status: u.status, preferredLang: u.preferred_lang,
    profile: { displayName: u.display_name ?? null, bio: u.bio ?? null, avatarUrl: u.avatar_url ?? null, locale: u.locale ?? u.preferred_lang, publicProfile: !!u.public_profile }
  };
}
