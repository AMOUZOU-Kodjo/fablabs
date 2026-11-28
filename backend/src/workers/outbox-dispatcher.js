import { pool } from '../db/pool.js';
import { generateRecommendations } from '../modules/submissions/submissions.service.js';
import { sendEmail } from '../modules/email/email.adapter.js';
import { buildPasswordResetEmail, buildVerificationEmail } from '../modules/email/email.templates.js';

const NOTIFICATION_TYPE = 'submission';

async function notify(client, userId, type, payload) {
  if (!userId) return;
  await client.query(
    `INSERT INTO notifications (user_id,channel,type,payload) VALUES ($1,'in_app',$2,$3::jsonb)`,
    [userId, type, JSON.stringify(payload || {})]
  );
}

async function notifyModeration(client, e, title) {
  const { rows } = await client.query(
    `SELECT DISTINCT ur.user_id FROM user_roles ur JOIN roles r ON r.id=ur.role_id
     WHERE r.code IN ('moderator_specialized','national_team','national_replacement','admin','superadmin')`
  );
  for (const row of rows) await notify(client, row.user_id, 'moderation', { title, eventType: e.event_type, aggregateId: e.aggregate_id, ...e.payload });
}

async function notifySubmitter(client, e, title) {
  const { rows } = await client.query(`SELECT submitter_id FROM submissions WHERE id=$1`, [e.aggregate_id]);
  await notify(client, rows[0]?.submitter_id, NOTIFICATION_TYPE, { title, eventType: e.event_type, aggregateId: e.aggregate_id, ...e.payload });
}

async function notifyAssignees(client, e, title) {
  const { rows } = await client.query(`SELECT moderator_id FROM review_assignments WHERE submission_id=$1 AND status='active'`, [e.aggregate_id]);
  for (const row of rows) await notify(client, row.moderator_id, NOTIFICATION_TYPE, { title, eventType: e.event_type, aggregateId: e.aggregate_id, ...e.payload });
}

const HANDLERS = {
  'submission.created': async (client, e) => { await notifyModeration(client, e, 'Nouvelle soumission'); },
  'submission.status_changed': async (client, e) => {
    await notifySubmitter(client, e, `Statut: ${e.payload?.to || ''}`);
    await notifyAssignees(client, e, `Statut: ${e.payload?.to || ''}`);
  },
  'submission.corrected': async (client, e) => notifyAssignees(client, e, 'Correction soumise'),
  'submission.approved': async (client, e) => notifySubmitter(client, e, 'Soumission approuvée'),
  'submission.approval_invalidated': async (client, e) => notifyAssignees(client, e, 'Approbations invalidées'),
  'assignment.recommend': async (client, e) => generateRecommendations(client, e.aggregate_id),
  'assignment.no_candidate': async (client, e) => notifyModeration(client, e, 'Aucun modérateur candidat'),
  'email.verification': async (_client, e) => sendEmail(buildVerificationEmail(e.payload)),
  'email.password_reset': async (_client, e) => sendEmail(buildPasswordResetEmail(e.payload)),
  'search.reindex': async (_client, e) => console.log('[outbox] reindex requested', e.payload),
};

async function dispatchOnce(limit = 20) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT * FROM outbox_events WHERE status IN ('pending','failed') AND available_at <= now() ORDER BY created_at ASC FOR UPDATE SKIP LOCKED LIMIT $1`,
      [limit]
    );
    for (const e of rows) {
      try {
        const handler = HANDLERS[e.event_type];
        if (handler) await handler(client, e);
        else console.log('[outbox] no handler', e.event_type);
        await client.query(`UPDATE outbox_events SET status='processed', processed_at=now(), last_error=NULL WHERE id=$1`, [e.id]);
      } catch (err) {
        const attempts = (e.attempts || 0) + 1;
        const terminal = attempts >= 10;
        await client.query(
          `UPDATE outbox_events SET status=$2, attempts=$3, last_error=$4, available_at=now() + ($5 || ' minutes')::interval WHERE id=$1`,
          [e.id, terminal ? 'dead' : 'failed', attempts, String(err.message || err).slice(0, 1000), String(Math.min(60, attempts * 5))]
        );
      }
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

export async function runOutboxDispatcher({ intervalMs = 15000 } = {}) {
  console.log('[outbox] dispatcher started');
  while (true) {
    try {
      const n = await dispatchOnce();
      if (n) console.log('[outbox] processed', n);
    } catch (e) {
      console.error('[outbox] error', e);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runOutboxDispatcher().catch((e) => { console.error(e); process.exit(1); });
}
