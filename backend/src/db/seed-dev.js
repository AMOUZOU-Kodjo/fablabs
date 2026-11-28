import { pool } from './pool.js';
import { hashPassword } from '../shared/utils/crypto.js';

async function main() {
  const email = process.env.DEV_ADMIN_EMAIL || 'admin@fablabs.tg';
  const password = process.env.DEV_ADMIN_PASSWORD || 'ChangeMe123456!';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT id FROM users WHERE lower(email)=lower($1)', [email]);
    let userId = existing.rows[0]?.id;
    if (!userId) {
      const pw = await hashPassword(password);
      const u = await client.query(`INSERT INTO users (email,password_hash,status,preferred_lang,email_verified_at) VALUES ($1,$2,'active','fr',now()) RETURNING id`, [email, pw]);
      userId = u.rows[0].id;
      await client.query(`INSERT INTO profiles (user_id,display_name,locale,public_profile) VALUES ($1,'Admin', 'fr', false)`, [userId]);
      await client.query(`INSERT INTO notification_preferences (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, [userId]);
    }
    const role = await client.query(`SELECT id FROM roles WHERE code='superadmin'`);
    if (role.rows[0]) {
      await client.query(`INSERT INTO user_roles (user_id,role_id,reason) VALUES ($1,$2,'dev seed') ON CONFLICT DO NOTHING`, [userId, role.rows[0].id]);
    }
    await client.query('COMMIT');
    console.log(`Seeded admin ${email}`);
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); await pool.end(); }
}

main().catch((e) => { console.error(e); process.exit(1); });
