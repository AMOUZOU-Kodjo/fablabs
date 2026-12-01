export const authRepository = {
  async findUserByEmail(client, email) {
    const { rows } = await client.query(
      `SELECT u.*, p.display_name, p.bio, p.avatar_url, p.locale, p.public_profile
       FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE lower(u.email)=lower($1) AND u.deleted_at IS NULL`,
      [email]
    );
    return rows[0] || null;
  },
  async findUserById(client, id) {
    const { rows } = await client.query(
      `SELECT u.*, p.display_name, p.bio, p.avatar_url, p.locale, p.public_profile
       FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=$1 AND u.deleted_at IS NULL`,
      [id]
    );
    return rows[0] || null;
  },
  async createUser(client, { email, passwordHash, preferredLang, displayName }) {
    const userRes = await client.query(
      `INSERT INTO users (email, password_hash, status, preferred_lang) VALUES ($1,$2,'pending_verification',$3)
       RETURNING *`,
      [email, passwordHash, preferredLang]
    );
    const user = userRes.rows[0];
    await client.query(
      `INSERT INTO profiles (user_id, display_name, locale, public_profile) VALUES ($1,$2,$3,false)`,
      [user.id, displayName, preferredLang]
    );
    await client.query(
      `INSERT INTO notification_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
      [user.id]
    );
    const roleRes = await client.query(`SELECT id FROM roles WHERE code='member'`);
    if (roleRes.rows[0]) {
      await client.query(
        `INSERT INTO user_roles (user_id, role_id, reason) VALUES ($1,$2,'registration') ON CONFLICT DO NOTHING`,
        [user.id, roleRes.rows[0].id]
      );
    }
    return this.findUserById(client, user.id);
  },
  async setEmailVerified(client, userId) {
    await client.query(
      `UPDATE users SET email_verified_at=now(), status='active', updated_at=now() WHERE id=$1 AND email_verified_at IS NULL`,
      [userId]
    );
  },
  async updatePassword(client, userId, passwordHash) {
    await client.query(`UPDATE users SET password_hash=$2, updated_at=now() WHERE id=$1`, [userId, passwordHash]);
  },
  async updateLastLogin(client, userId) {
    await client.query(`UPDATE users SET last_login_at=now(), updated_at=now() WHERE id=$1`, [userId]);
  },
  async insertAuthToken(client, { userId, purpose, tokenHash, expiresAt, requestedIp }) {
    await client.query(
      `INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at, requested_ip) VALUES ($1,$2,$3,$4,$5)`,
      [userId, purpose, tokenHash, expiresAt, requestedIp || null]
    );
  },
  async findPendingVerificationTokens(client, userId) {
    const { rows } = await client.query(
      `SELECT * FROM auth_tokens WHERE user_id=$1 AND purpose='email_verification' AND consumed_at IS NULL AND expires_at > now() ORDER BY created_at DESC`,
      [userId]
    );
    return rows;
  },
  async incrementTokenAttempts(client, id) {
    await client.query(`UPDATE auth_tokens SET attempts = attempts + 1 WHERE id=$1`, [id]);
  },
  async consumeAuthToken(client, { purpose, tokenHash }) {
    const { rows } = await client.query(
      `UPDATE auth_tokens SET consumed_at=now() WHERE purpose=$1 AND token_hash=$2 AND consumed_at IS NULL AND expires_at > now()
       RETURNING *`,
      [purpose, tokenHash]
    );
    return rows[0] || null;
  },
  async findSessionByTokenHash(client, tokenHash) {
    const { rows } = await client.query(
      `SELECT s.*, u.email, u.email_verified_at, u.status as user_status, u.preferred_lang, u.deleted_at,
              p.display_name, p.bio, p.avatar_url, p.locale, p.public_profile
       FROM sessions s
       JOIN users u ON u.id=s.user_id
       LEFT JOIN profiles p ON p.user_id=u.id
       WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at > now() AND s.absolute_expires_at > now() AND u.deleted_at IS NULL`,
      [tokenHash]
    );
    return rows[0] || null;
  },
  async createSession(client, { userId, tokenHash, csrfTokenHash, ip, userAgent, expiresAt, absoluteExpiresAt }) {
    const { rows } = await client.query(
      `INSERT INTO sessions (user_id, token_hash, csrf_token_hash, ip, user_agent, expires_at, absolute_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [userId, tokenHash, csrfTokenHash, ip || null, userAgent || null, expiresAt, absoluteExpiresAt]
    );
    return rows[0];
  },
  async touchSession(client, id, expiresAt) {
    await client.query(`UPDATE sessions SET last_seen_at=now(), expires_at=$2 WHERE id=$1`, [id, expiresAt]);
  },
  async revokeSession(client, id, reason = 'logout') {
    await client.query(`UPDATE sessions SET revoked_at=now(), revoked_reason=$2 WHERE id=$1 AND revoked_at IS NULL`, [id, reason]);
  },
  async revokeUserSessions(client, userId, reason = 'password_change') {
    await client.query(`UPDATE sessions SET revoked_at=now(), revoked_reason=$2 WHERE user_id=$1 AND revoked_at IS NULL`, [userId, reason]);
  },
  async listUserSessions(client, userId) {
    const { rows } = await client.query(
      `SELECT id, ip, user_agent, created_at, last_seen_at, expires_at FROM sessions
       WHERE user_id=$1 AND revoked_at IS NULL AND expires_at > now() ORDER BY last_seen_at DESC`,
      [userId]
    );
    return rows;
  },
  async deleteSessionByIdForUser(client, userId, sessionId) {
    const { rowCount } = await client.query(
      `UPDATE sessions SET revoked_at=now(), revoked_reason='logout' WHERE id=$1 AND user_id=$2 AND revoked_at IS NULL`,
      [sessionId, userId]
    );
    return rowCount > 0;
  },
  async getEffectivePermissions(client, userId) {
    const { rows } = await client.query(
      `SELECT DISTINCT p.code, ur.scope_type, ur.scope_id
       FROM user_roles ur
       JOIN roles r ON r.id=ur.role_id
       JOIN role_permissions rp ON rp.role_id=r.id
       JOIN permissions p ON p.id=rp.permission_id
       WHERE ur.user_id=$1 AND (ur.valid_from IS NULL OR ur.valid_from <= now()) AND (ur.valid_to IS NULL OR ur.valid_to > now())`,
      [userId]
    );
    return rows.map((r) => ({ code: r.code, scopeType: r.scope_type, scopeId: r.scope_id }));
  },
  async getUserRoles(client, userId) {
    const { rows } = await client.query(
      `SELECT r.code, ur.scope_type, ur.scope_id, ur.valid_from, ur.valid_to
       FROM user_roles ur JOIN roles r ON r.id=ur.role_id
       WHERE ur.user_id=$1 AND (ur.valid_from IS NULL OR ur.valid_from <= now()) AND (ur.valid_to IS NULL OR ur.valid_to > now())`,
      [userId]
    );
    return rows.map((r) => ({ code: r.code, scopeType: r.scope_type, scopeId: r.scope_id, validFrom: r.valid_from, validTo: r.valid_to }));
  },
  async getUserOrganizations(client, userId) {
    const { rows } = await client.query(
      `SELECT o.id, o.slug, o.verification_status, o.is_published, m.member_role, m.is_representative,
              COALESCE(ot.name, o.slug) as name
       FROM organization_memberships m
       JOIN organizations o ON o.id=m.organization_id
       LEFT JOIN organization_translations ot ON ot.organization_id=o.id AND ot.lang='fr'
       WHERE m.user_id=$1 AND m.status='active' AND o.deleted_at IS NULL`,
      [userId]
    );
    return rows.map((r) => ({ id: r.id, name: r.name, membershipRole: r.member_role, isRepresentative: r.is_representative, verificationStatus: r.verification_status, isPublished: r.is_published }));
  }
};
