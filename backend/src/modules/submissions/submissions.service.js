import { pool } from '../../db/pool.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../shared/errors/app-error.js';
import { parsePagination, pageMeta } from '../../shared/utils/pagination.js';
import { audit } from '../../shared/utils/audit.js';
import { authorizationService } from '../permissions/authorization.service.js';
import { computeMajorChange } from './major-change.js';

const OPEN_STATUSES = ['submitted', 'in_review', 'corrections_requested'];
const CORRECTABLE_STATUSES = [...OPEN_STATUSES, 'published'];
const SUBMISSION_STATUSES = ['draft', 'submitted', 'in_review', 'corrections_requested', 'approved', 'published', 'suspended', 'archived', 'rejected'];
const DECISIONS = ['approve', 'request_changes', 'reject'];

function slaState(sub, now = Date.now()) {
  if (sub.sla_suspended_at) return 'suspended';
  if (!sub.sla_due_at) return null;
  const due = new Date(sub.sla_due_at).getTime();
  if (now > due) return 'overdue';
  if (now > due - 6 * 3600 * 1000) return 'at_risk';
  return 'on_track';
}

function approvalModeFor(archive) {
  if (['restricted', 'confidential'].includes(archive.sensitivity)) return 'dual';
  if (['claimed', 'validated'].includes(archive.official_status)) return 'reinforced';
  return 'single';
}

async function getSubmission(client, id, forUpdate = false) {
  const { rows } = await client.query(`SELECT * FROM submissions WHERE id=$1${forUpdate ? ' FOR UPDATE' : ''}`, [id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0];
}

async function getVersion(client, id) {
  const { rows } = await client.query(`SELECT * FROM content_versions WHERE id=$1`, [id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0];
}

async function nextVersion(client, archiveItemId, payload, userId, isMajor = true) {
  const { rows } = await client.query(`SELECT COALESCE(MAX(version_number),0)+1 AS n FROM content_versions WHERE archive_item_id=$1`, [archiveItemId]);
  const v = await client.query(
    `INSERT INTO content_versions (archive_item_id,version_number,payload,is_major_change,created_by)
     VALUES ($1,$2,$3::jsonb,$4,$5) RETURNING *`,
    [archiveItemId, Number(rows[0].n), JSON.stringify(payload || {}), isMajor, userId]
  );
  return v.rows[0];
}

async function enqueue(client, eventType, aggregateId, payload, aggregateType = 'submission') {
  await client.query(
    `INSERT INTO outbox_events (event_type,aggregate_type,aggregate_id,payload,status,available_at)
     VALUES ($1,$2,$3,$4::jsonb,'pending',now())`,
    [eventType, aggregateType, aggregateId, JSON.stringify(payload || {})]
  );
}

async function history(client, submissionId, from, to, actorId, reason, slaAction = null) {
  await client.query(
    `INSERT INTO submission_state_history (submission_id,from_status,to_status,actor_id,reason,sla_action)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [submissionId, from, to, actorId, reason || null, slaAction]
  );
}

async function setStatus(client, submission, status, actorId, reason) {
  if (submission.editorial_status === status) return;
  await client.query(`UPDATE submissions SET editorial_status=$2, updated_at=now() WHERE id=$1`, [submission.id, status]);
  await history(client, submission.id, submission.editorial_status, status, actorId, reason);
  await enqueue(client, 'submission.status_changed', submission.id, { from: submission.editorial_status, to: status });
}

async function applyVersionPayload(client, archiveId, payload, userId) {
  if (Array.isArray(payload.translations)) {
    await client.query(`DELETE FROM archive_item_translations WHERE archive_item_id=$1`, [archiveId]);
    for (const translation of payload.translations) {
      await client.query(
        `INSERT INTO archive_item_translations (archive_item_id,lang,title,summary,body,tags) VALUES ($1,$2,$3,$4,$5,$6)`,
        [archiveId, translation.lang, translation.title, translation.summary || null, translation.body || null, translation.tags || []]
      );
    }
  }
  if (Array.isArray(payload.fileIds)) {
    await client.query(`DELETE FROM archive_item_files WHERE archive_item_id=$1`, [archiveId]);
    for (const fileId of payload.fileIds) {
      await client.query(
        `INSERT INTO archive_item_files (archive_item_id,file_id,role,added_by) VALUES ($1,$2,$3,$4) ON CONFLICT (archive_item_id,file_id) DO NOTHING`,
        [archiveId, fileId, payload.fileRoles?.[fileId] || 'attachment', userId]
      );
    }
  }
}

async function approvedRows(client, submissionId, versionId) {
  const { rows } = await client.query(
    `SELECT moderator_id, approval_index, created_at FROM review_decisions
     WHERE submission_id=$1 AND content_version_id=$2 AND decision='approve' AND invalidated_at IS NULL
     ORDER BY approval_index`,
    [submissionId, versionId]
  );
  return rows;
}

async function submissionContext(client, submission) { return authorizationService.buildContext(submission, client); }

async function assertCanCreate(user, archive, context) {
      await authorizationService.assert(user.id, 'submission.create', { context });
      if (archive.created_by === user.id) return;
  if (context.organizationId) {
    const { rows } = await pool.query(`SELECT 1 FROM organization_memberships WHERE organization_id=$1 AND user_id=$2 AND status='active'`, [context.organizationId, user.id]);
    if (rows.length && await authorizationService.hasPermission(user.id, 'archive.update:own_draft', context)) return;
  }
  throw new AppError('PERMISSION_DENIED');
}

async function archivePayload(client, archive) {
  const { rows: translations } = await client.query(`SELECT lang,title,summary,body,tags FROM archive_item_translations WHERE archive_item_id=$1`, [archive.id]);
  const { rows: files } = await client.query(`SELECT file_id,role FROM archive_item_files WHERE archive_item_id=$1`, [archive.id]);
  const specialized = {};
  for (const [table, fields] of Object.entries({
    projects: ['started_on','ended_on','budget','currency','status'],
    documents: ['doc_type','pages','language_primary'],
    equipment_models: ['manufacturer','model_name','category','technical_specs'],
    events: ['starts_at','ends_at','event_format','registration_url','capacity'],
  })) {
    const r = await client.query(`SELECT ${fields.join(',')} FROM ${table} WHERE archive_item_id=$1`, [archive.id]);
    if (r.rows[0]) specialized[table] = r.rows[0];
  }
  const auth = await client.query(`SELECT * FROM publication_authorizations WHERE archive_item_id=$1 ORDER BY created_at DESC LIMIT 1`, [archive.id]);
  return {
    translations: translations.map((t) => ({ ...t, tags: t.tags || [] })),
    fileIds: files.map((f) => f.file_id),
    fileRoles: files.reduce((acc, f) => ({ ...acc, [f.file_id]: f.role }), {}),
    specialized,
    sensitivity: archive.sensitivity,
    visibility: archive.visibility,
    officialStatus: archive.official_status,
    publicationAuthorization: auth.rows[0] || null,
  };
}

async function buildSummary(client, sub) {
  const archive = await client.query(`SELECT id,item_type,sensitivity,editorial_status FROM archive_items WHERE id=$1`, [sub.archive_item_id]);
  const itemType = archive.rows[0]?.item_type || null;
  const title = await client.query(`SELECT title FROM archive_item_translations WHERE archive_item_id=$1 ORDER BY (lang='fr') DESC LIMIT 1`, [sub.archive_item_id]);
  const approvals = await approvedRows(client, sub.id, sub.current_version_id);
  const state = slaState(sub);
  const due = sub.sla_due_at ? new Date(sub.sla_due_at).getTime() : null;
  return {
    id: sub.id,
    archiveItemId: sub.archive_item_id,
    archiveTitle: title.rows[0]?.title || null,
    itemType,
    submitterId: sub.submitter_id,
    submissionKind: sub.submission_kind,
    editorialStatus: sub.editorial_status,
    approvalMode: sub.approval_mode,
    requiredApprovals: sub.required_approvals,
    approvedCount: approvals.length,
    currentVersionId: sub.current_version_id,
    assignedModeratorId: sub.assigned_moderator_id,
    sensitivity: archive.rows[0]?.sensitivity || null,
    slaDueAt: sub.sla_due_at,
    slaRemainingSeconds: due ? Math.max(0, Math.round((due - Date.now()) / 1000)) : null,
    slaStatus: state,
    submittedAt: sub.submitted_at,
    closedAt: sub.closed_at,
  };
}

async function mapDetail(client, sub, user) {
  const summary = await buildSummary(client, sub);
  const version = await getVersion(client, sub.current_version_id);
  const approvals = await approvedRows(client, sub.id, sub.current_version_id);
  const { rows: assignments } = await client.query(`SELECT * FROM review_assignments WHERE submission_id=$1 AND status='active' ORDER BY assigned_at DESC`, [sub.id]);
  const { rows: decisions } = await client.query(`SELECT * FROM review_decisions WHERE submission_id=$1 ORDER BY created_at DESC`, [sub.id]);
  const { rows: latestHistory } = await client.query(`SELECT * FROM submission_state_history WHERE submission_id=$1 ORDER BY created_at DESC LIMIT 10`, [sub.id]);
  const context = await submissionContext(client, sub);
  const canApprove = await authorizationService.canDecideSubmission(user, sub, client, approvals.length === 1);
  const reasonCannotApprove = canApprove ? null : approvals.some((a) => a.moderator_id === user?.id)
    ? 'ALREADY_APPROVED'
    : await authorizationService.isContributor(user?.id, sub, client) ? 'CONTRIBUTOR' : 'PERMISSION_DENIED';
  return {
    ...summary,
    archive: { id: sub.archive_item_id, itemType: summary.itemType, editorialStatus: sub.editorial_status },
    currentVersion: { id: version.id, versionNumber: version.version_number, isMajorChange: version.is_major_change, createdAt: version.created_at, payload: version.payload },
    approvalProgress: {
      required: sub.required_approvals,
      approved: approvals.length,
      approvers: approvals.map((a) => ({ moderatorId: a.moderator_id, approvalIndex: a.approval_index, decidedAt: a.created_at })),
      canApprove,
      reasonCannotApprove,
    },
    assignments: assignments.map(mapAssignment),
    decisions: decisions.map(mapDecision),
    latestHistory: latestHistory.map(mapHistory),
  };
}

function mapDecision(d) {
  return {
    id: d.id, submissionId: d.submission_id, contentVersionId: d.content_version_id, moderatorId: d.moderator_id,
    decision: d.decision, approvalIndex: d.approval_index, comment: d.comment, invalidatedAt: d.invalidated_at, createdAt: d.created_at,
  };
}
function mapHistory(h) {
  return { id: h.id, fromStatus: h.from_status, toStatus: h.to_status, actorId: h.actor_id, reason: h.reason, slaAction: h.sla_action, createdAt: h.created_at };
}
function mapAssignment(a) {
  return {
    id: a.id, submissionId: a.submission_id, moderatorId: a.moderator_id, assignedBy: a.assigned_by,
    assignmentKind: a.assignment_kind, justification: a.justification, status: a.status,
    assignedAt: a.assigned_at, releasedAt: a.released_at,
  };
}

async function submissionScope(user, query) {
  const scope = query.scope || 'mine';
  if (!['mine', 'assigned'].includes(scope)) throw new AppError('VALIDATION_ERROR', [{ field: 'scope', issue: 'invalid' }]);
  const context = {};
  if (scope === 'mine') await authorizationService.assert(user.id, 'submission.read:own', { context });
  else await authorizationService.assert(user.id, 'submission.read:assigned', { context });
  const args = [];
  const where = [];
  if (scope === 'mine') {
    args.push(user.id);
    where.push(`s.submitter_id=$${args.length}`);
  } else {
    args.push(user.id);
    where.push(`EXISTS (SELECT 1 FROM review_assignments ra WHERE ra.submission_id=s.id AND ra.moderator_id=$${args.length} AND ra.status='active')`);
  }
  return { args, where };
}

export const submissionsService = {
  async create(user, body, ctx) {
    if (!user?.id) throw new AppError('UNAUTHENTICATED');
    return withTransaction(async (client) => {
      const { rows } = await client.query(`SELECT * FROM archive_items WHERE id=$1 AND deleted_at IS NULL FOR UPDATE`, [body.archiveItemId]);
      const archive = rows[0];
      if (!archive) throw new AppError('NOT_FOUND');
      if (!['draft', 'corrections_requested', 'approved'].includes(archive.editorial_status)) throw new AppError('INVALID_TRANSITION');
      const context = await submissionContext(client, { archive_item_id: archive.id });
      await assertCanCreate(user, archive, context);
      const translations = (await client.query(`SELECT lang,title FROM archive_item_translations WHERE archive_item_id=$1`, [archive.id])).rows;
      if (!translations.some((t) => t.lang === 'fr' && t.title)) throw new AppError('VALIDATION_ERROR', [{ field: 'translations', issue: 'fr_required' }]);
      const { rows: active } = await client.query(`SELECT id FROM submissions WHERE archive_item_id=$1 AND editorial_status IN ('submitted','in_review','corrections_requested')`, [archive.id]);
      if (active.length) throw new AppError('INVALID_TRANSITION');
      const payload = await archivePayload(client, archive);
      const mode = approvalModeFor(archive);
      const sla = await client.query(`SELECT target_hours FROM moderation_sla_policies WHERE approval_mode=$1`, [mode]);
      const version = archive.current_version_id ? await getVersion(client, archive.current_version_id) : await nextVersion(client, archive.id, payload, user.id);
      const ins = await client.query(
        `INSERT INTO submissions (archive_item_id,submitter_id,submission_kind,editorial_status,approval_mode,required_approvals,current_version_id,sla_due_at,submitted_at)
         VALUES ($1,$2,$3,'submitted',$4,$5,$6,$7,now()) RETURNING *`,
        [archive.id, user.id, body.submissionKind || 'new', mode, mode === 'dual' ? 2 : 1, version.id,
          new Date(Date.now() + Number(sla.rows[0]?.target_hours || 168) * 3600 * 1000).toISOString()]
      );
      const sub = ins.rows[0];
      await client.query(`UPDATE archive_items SET editorial_status='submitted', current_version_id=COALESCE(current_version_id,$2), updated_at=now() WHERE id=$1`, [archive.id, version.id]);
      await history(client, sub.id, null, 'submitted', user.id, body.note || 'Submission created');
      await enqueue(client, 'submission.created', sub.id, { submissionId: sub.id, requestId: ctx.requestId });
      await enqueue(client, 'assignment.recommend', sub.id, { submissionId: sub.id, requestId: ctx.requestId });
      await audit({ actorId: user.id, action: 'submission.create', entityType: 'submission', entityId: sub.id, requestId: ctx.requestId });
      return mapDetail(client, sub, user);
    });
  },

  async list(user, query) {
    const pg = parsePagination(query);
    const { args, where } = await submissionScope(user, query);
    if (query.status) { args.push(query.status); where.push(`s.editorial_status=$${args.length}`); }
    if (query.kind) { args.push(query.kind); where.push(`s.submission_kind=$${args.length}`); }
    if (query.archiveItemId) { args.push(query.archiveItemId); where.push(`s.archive_item_id=$${args.length}`); }
    if (query.q) {
      args.push(`%${query.q}%`);
      where.push(`EXISTS (SELECT 1 FROM archive_item_translations t WHERE t.archive_item_id=s.archive_item_id AND t.title ILIKE $${args.length})`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM submissions s ${whereSql}`, args);
    args.push(pg.limit, pg.offset);
    const { rows } = await pool.query(`SELECT s.* FROM submissions s ${whereSql} ORDER BY s.submitted_at DESC LIMIT $${args.length-1} OFFSET $${args.length}`, args);
    return { rows: await Promise.all(rows.map((r) => buildSummary(pool, r))), page: pg.page, pageSize: pg.pageSize, total: count.rows[0].total };
  },

  async stats(user, query) {
    const { args, where } = await submissionScope(user, query);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `SELECT s.editorial_status AS status, COUNT(*)::int AS count FROM submissions s ${whereSql} GROUP BY s.editorial_status`,
      args,
    );
    const byStatus = Object.fromEntries(SUBMISSION_STATUSES.map((status) => [status, 0]));
    for (const row of rows) byStatus[row.status] = row.count;
    const total = Object.values(byStatus).reduce((sum, count) => sum + count, 0);
    return {
      total,
      byStatus,
      needsAttention: byStatus.submitted + byStatus.in_review + byStatus.corrections_requested,
      inReview: byStatus.in_review,
      correctionsRequested: byStatus.corrections_requested,
      published: byStatus.published,
    };
  },

  async getById(user, id) {
    const sub = await getSubmission(pool, id);
    if (!(await authorizationService.canReadSubmission(user, sub))) throw new AppError('NOT_FOUND');
    return mapDetail(pool, sub, user);
  },

  async history(user, id, query) {
    const sub = await getSubmission(pool, id);
    if (!(await authorizationService.canReadSubmission(user, sub))) throw new AppError('NOT_FOUND');
    const pg = parsePagination(query);
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM submission_state_history WHERE submission_id=$1`, [id]);
    const { rows } = await pool.query(`SELECT * FROM submission_state_history WHERE submission_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`, [id, pg.limit, pg.offset]);
    return { rows: rows.map(mapHistory), page: pg.page, pageSize: pg.pageSize, total: count.rows[0].total };
  },

  async decisions(user, id) {
    const sub = await getSubmission(pool, id);
    if (!(await authorizationService.canReadSubmission(user, sub))) throw new AppError('NOT_FOUND');
    const { rows } = await pool.query(`SELECT * FROM review_decisions WHERE submission_id=$1 ORDER BY created_at DESC`, [id]);
    return rows.map(mapDecision);
  },

  async corrections(user, id, body, ctx) {
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      if (sub.submitter_id !== user.id && !(await authorizationService.hasPermission(user.id, 'submission.publish', {}))) throw new AppError('NOT_FOUND');
      if (!CORRECTABLE_STATUSES.includes(sub.editorial_status)) throw new AppError('INVALID_TRANSITION');
      const archive = (await client.query(`SELECT * FROM archive_items WHERE id=$1`, [sub.archive_item_id])).rows[0];
      const current = await getVersion(client, sub.current_version_id);
      const nextPayload = {
        ...(current.payload || {}),
        ...(body.translations ? { translations: body.translations } : {}),
        ...(body.specialized ? { specialized: { ...(current.payload?.specialized || {}), ...body.specialized } } : {}),
        ...(body.fileIds ? { fileIds: body.fileIds } : {}),
      };
      const { isMajor } = computeMajorChange(sub, current.payload || {}, nextPayload);
      const version = await nextVersion(client, sub.archive_item_id, nextPayload, user.id, isMajor);
      await client.query(`UPDATE submissions SET current_version_id=$2, editorial_status='in_review', updated_at=now() WHERE id=$1`, [id, version.id]);
      await client.query(`UPDATE archive_items SET current_version_id=$2, editorial_status=CASE WHEN editorial_status='published' THEN 'in_review' ELSE editorial_status END, updated_at=now() WHERE id=$1`, [sub.archive_item_id, version.id]);
      await history(client, id, sub.editorial_status, 'in_review', user.id, body.changeSummary || 'Correction submitted');
      if (isMajor) {
        await client.query(`UPDATE review_decisions SET invalidated_at=now() WHERE submission_id=$1 AND invalidated_at IS NULL AND decision='approve'`, [id]);
        await enqueue(client, 'submission.approval_invalidated', id, { submissionId: id, versionId: version.id });
      }
      await enqueue(client, 'submission.corrected', id, { submissionId: id, versionId: version.id, isMajor });
      await audit({ actorId: user.id, action: 'submission.correction', entityType: 'submission', entityId: id, requestId: ctx.requestId, details: { isMajor } });
      const updated = await getSubmission(client, id);
      return mapDetail(client, updated, user);
    });
  },

  async decide(user, id, body, ctx) {
    if (!DECISIONS.includes(body.decision)) throw new AppError('VALIDATION_ERROR', [{ field: 'decision', issue: 'invalid' }]);
    if (!body.contentVersionId) throw new AppError('VALIDATION_ERROR', [{ field: 'contentVersionId', issue: 'required' }]);
    if (body.decision !== 'approve' && !body.comment) throw new AppError('VALIDATION_ERROR', [{ field: 'comment', issue: 'required' }]);
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      if (!OPEN_STATUSES.includes(sub.editorial_status)) throw new AppError('INVALID_TRANSITION');
      if (body.contentVersionId !== sub.current_version_id) throw new AppError('VERSION_APPROVAL_INVALIDATED');
      const approvals = await approvedRows(client, id, sub.current_version_id);
      const second = approvals.length > 0;
      if (second && approvals.some((a) => a.moderator_id === user.id)) throw new AppError('DUPLICATE_APPROVER');
      if (!(await authorizationService.canDecideSubmission(user, sub, client, second))) throw new AppError('SELF_APPROVAL_FORBIDDEN');
      const existing = await client.query(`SELECT 1 FROM review_decisions WHERE submission_id=$1 AND content_version_id=$2 AND moderator_id=$3`, [id, sub.current_version_id, user.id]);
      if (existing.rowCount) throw new AppError('DUPLICATE_APPROVER');
      const ins = await client.query(
        `INSERT INTO review_decisions (submission_id,content_version_id,moderator_id,decision,approval_index,comment)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [id, sub.current_version_id, user.id, body.decision, body.decision === 'approve' ? approvals.length + 1 : null, body.comment || null]
      );
      const decision = ins.rows[0];
      if (body.decision === 'approve') {
        const after = await approvedRows(client, id, sub.current_version_id);
        if (after.length >= sub.required_approvals) {
          await setStatus(client, sub, 'approved', user.id, 'All approvals collected');
          await client.query(`UPDATE archive_items SET editorial_status='approved', updated_at=now() WHERE id=$1`, [sub.archive_item_id]);
          await enqueue(client, 'submission.approved', id, { submissionId: id, versionId: sub.current_version_id });
        } else {
          await setStatus(client, sub, 'in_review', user.id, 'First approval recorded');
        }
      } else {
        const status = body.decision === 'reject' ? 'rejected' : 'corrections_requested';
        await setStatus(client, sub, status, user.id, body.comment);
        await client.query(`UPDATE archive_items SET editorial_status=$2, updated_at=now() WHERE id=$1`, [sub.archive_item_id, status]);
      }
      await audit({ actorId: user.id, action: 'submission.decide', entityType: 'submission', entityId: id, requestId: ctx.requestId, details: { decision: body.decision } });
      return mapDecision(decision);
    });
  },

  async transition(user, id, action, body, ctx) {
    const config = {
      publish: { from: ['approved'], to: 'published', permission: 'submission.publish' },
      suspend: { from: ['published'], to: 'suspended', permission: 'submission.publish' },
      restore: { from: ['suspended'], to: 'published', permission: 'submission.publish' },
      archive: { from: ['rejected', 'published', 'suspended', 'approved'], to: 'archived', permission: 'submission.publish' },
    }[action];
    if (!config) throw new AppError('VALIDATION_ERROR', [{ field: 'action', issue: 'invalid' }]);
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      await authorizationService.assert(user.id, config.permission, { context: await submissionContext(client, sub) });
      if (!config.from.includes(sub.editorial_status)) throw new AppError('INVALID_TRANSITION');
      const archive = (await client.query(`SELECT * FROM archive_items WHERE id=$1`, [sub.archive_item_id])).rows[0];
      if (action === 'publish') {
        const version = await getVersion(client, sub.current_version_id);
        await applyVersionPayload(client, sub.archive_item_id, version.payload || {}, user.id);
        await authorizationService.assert(user.id, 'submission.publish', { context: await submissionContext(client, sub) });
        const translations = await client.query(`SELECT 1 FROM archive_item_translations WHERE archive_item_id=$1 AND lang='fr' AND title<>''`, [sub.archive_item_id]);
        if (!translations.rowCount) throw new AppError('VALIDATION_ERROR', [{ field: 'translations', issue: 'fr_required' }]);
        const rights = await client.query(`SELECT 1 FROM publication_authorizations WHERE archive_item_id=$1 AND (reuse_allowed=true OR license_code IS NOT NULL)`, [sub.archive_item_id]);
        if (!rights.rowCount) throw new AppError('RIGHTS_NOT_GRANTED');
        const files = await client.query(`SELECT 1 FROM archive_item_files af JOIN files f ON f.id=af.file_id WHERE af.archive_item_id=$1 AND f.scan_status<>'clean' AND f.deleted_at IS NULL`, [sub.archive_item_id]);
        if (files.rowCount) throw new AppError('FILE_NOT_CLEAN');
      }
      if (['suspend', 'archive'].includes(action) && !body?.reason) throw new AppError('VALIDATION_ERROR', [{ field: 'reason', issue: 'required' }]);
      await setStatus(client, sub, config.to, user.id, body?.reason);
      await client.query(
        `UPDATE archive_items SET editorial_status=$2::varchar, publication_date=CASE WHEN $2::varchar='published' THEN COALESCE(publication_date,now()) ELSE publication_date END, updated_at=now() WHERE id=$1`,
        [sub.archive_item_id, config.to]
      );
      if (config.to === 'published' || config.to === 'archived' || config.to === 'rejected') {
        await client.query(`UPDATE submissions SET closed_at=CASE WHEN closed_at IS NULL AND $2::text IN ('published','archived') THEN now() ELSE closed_at END WHERE id=$1`, [id, config.to]);
      }
      await audit({ actorId: user.id, action: `submission.${action}`, entityType: 'submission', entityId: id, requestId: ctx.requestId });
      const updated = await getSubmission(client, id);
      return mapDetail(client, updated, user);
    });
  },

  async withdraw(user, id, body, ctx) {
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      if (sub.editorial_status !== 'published') throw new AppError('INVALID_TRANSITION');
      if (sub.submitter_id !== user.id && !(await authorizationService.isContributor(user.id, sub, client))) throw new AppError('PERMISSION_DENIED');
      const reason = body?.reason || 'Retrait par le contributeur';
      await setStatus(client, sub, 'suspended', user.id, reason);
      await client.query(
        `UPDATE archive_items SET editorial_status='suspended'::varchar, updated_at=now() WHERE id=$1`,
        [sub.archive_item_id]
      );
      await enqueue(client, 'submission.withdrawn', id, { submissionId: id, requestId: ctx?.requestId });
      await audit({ actorId: user.id, action: 'submission.withdraw', entityType: 'submission', entityId: id, requestId: ctx?.requestId });
      const updated = await getSubmission(client, id);
      return mapDetail(client, updated, user);
    });
  },

  async delete(user, id, ctx) {
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      if (sub.editorial_status !== 'suspended') throw new AppError('INVALID_TRANSITION');
      if (sub.submitter_id !== user.id) throw new AppError('PERMISSION_DENIED');

      await client.query(`DELETE FROM review_decisions WHERE submission_id=$1`, [id]);
      await client.query(`DELETE FROM review_assignments WHERE submission_id=$1`, [id]);
      await client.query(`DELETE FROM assignment_recommendations WHERE submission_id=$1`, [id]);
      await client.query(`DELETE FROM submission_state_history WHERE submission_id=$1`, [id]);
      await client.query(`DELETE FROM submissions WHERE id=$1`, [id]);
      await client.query(`UPDATE archive_items SET current_version_id=NULL, updated_at=now() WHERE id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM content_versions WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`UPDATE files SET deleted_at=now(), updated_at=now() WHERE id IN (SELECT file_id FROM archive_item_files WHERE archive_item_id=$1) AND deleted_at IS NULL`, [sub.archive_item_id]);
      await client.query(`DELETE FROM archive_item_files WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM archive_item_translations WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM project_contributors WHERE project_id IN (SELECT archive_item_id FROM projects WHERE archive_item_id=$1)`, [sub.archive_item_id]);
      await client.query(`DELETE FROM projects WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM documents WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM equipment_units WHERE model_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM equipment_models WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM events WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`DELETE FROM publication_authorizations WHERE archive_item_id=$1`, [sub.archive_item_id]);
      await client.query(`UPDATE archive_items SET deleted_at=now(), updated_at=now() WHERE id=$1`, [sub.archive_item_id]);
      await audit({ actorId: user.id, action: 'submission.delete', entityType: 'submission', entityId: id, requestId: ctx?.requestId, details: { archiveItemId: sub.archive_item_id } });
      return { deleted: true };
    });
  },

  async listAssignments(user, id) {
    const sub = await getSubmission(pool, id);
    if (!(await authorizationService.canReadSubmission(user, sub))) throw new AppError('NOT_FOUND');
    const { rows } = await pool.query(`SELECT * FROM review_assignments WHERE submission_id=$1 ORDER BY assigned_at DESC`, [id]);
    return rows.map(mapAssignment);
  },

  async createAssignment(user, id, body, ctx) {
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      await authorizationService.assert(user.id, 'moderation.assign.confirm', { context: await submissionContext(client, sub) });
      const context = await submissionContext(client, sub);
      const eligible = await eligibleModerators(client, sub, context);
      if (!eligible.some((m) => m.id === body.moderatorId)) throw new AppError('CANDIDATE_NOT_ELIGIBLE');
      if (await authorizationService.isContributor(body.moderatorId, sub, client)) throw new AppError('CANDIDATE_NOT_ELIGIBLE');
      const kind = body.assignmentKind || 'manual';
      if (kind === 'manual' && !body.justification) throw new AppError('VALIDATION_ERROR', [{ field: 'justification', issue: 'required' }]);
      await client.query(`UPDATE review_assignments SET status='released', released_at=now() WHERE submission_id=$1 AND status='active'`, [id]);
      const { rows } = await client.query(
        `INSERT INTO review_assignments (submission_id,moderator_id,assigned_by,assignment_kind,justification,status)
         VALUES ($1,$2,$3,$4,$5,'active') RETURNING *`,
        [id, body.moderatorId, user.id, kind, body.justification || null]
      );
      await client.query(`UPDATE submissions SET assigned_moderator_id=$2, editorial_status=CASE WHEN editorial_status='submitted' THEN 'in_review' ELSE editorial_status END, updated_at=now() WHERE id=$1`, [id, body.moderatorId]);
      await history(client, id, sub.editorial_status, 'in_review', user.id, body.justification || 'Assignment confirmed');
      await audit({ actorId: user.id, action: 'submission.assign', entityType: 'submission', entityId: id, requestId: ctx.requestId, details: { moderatorId: body.moderatorId } });
      return mapAssignment(rows[0]);
    });
  },

  async deleteAssignment(user, id, assignmentId, body, ctx) {
    return withTransaction(async (client) => {
      const sub = await getSubmission(client, id, true);
      await authorizationService.assert(user.id, 'moderation.assign.confirm', { context: await submissionContext(client, sub) });
      if (!body?.reason) throw new AppError('VALIDATION_ERROR', [{ field: 'reason', issue: 'required' }]);
      const { rows } = await client.query(`UPDATE review_assignments SET status='released', released_at=now() WHERE id=$1 AND submission_id=$2 AND status='active' RETURNING *`, [assignmentId, id]);
      if (!rows[0]) throw new AppError('NOT_FOUND');
      await client.query(`UPDATE submissions SET assigned_moderator_id=NULL, updated_at=now() WHERE id=$1 AND assigned_moderator_id=$2`, [id, rows[0].moderator_id]);
      await audit({ actorId: user.id, action: 'submission.unassign', entityType: 'submission', entityId: id, requestId: ctx.requestId, details: { assignmentId, reason: body.reason } });
    });
  },

  async recommendations(user, id) {
    const sub = await getSubmission(pool, id);
    if (!(await authorizationService.canReadSubmission(user, sub))) throw new AppError('NOT_FOUND');
    const { rows } = await pool.query(`SELECT r.*, p.display_name FROM assignment_recommendations r LEFT JOIN profiles p ON p.user_id=r.candidate_user_id WHERE r.submission_id=$1 ORDER BY r.rank`, [id]);
    return rows.map((r) => ({
      id: r.id, submissionId: r.submission_id, candidateUserId: r.candidate_user_id,
      candidateDisplayName: r.display_name || null, score: Number(r.score), factors: r.factors,
      rank: r.rank, status: r.status, hasConflictOfInterest: Boolean(r.factors?.conflict),
      eligible: !r.factors?.conflict,
    }));
  },

  async generateRecommendations(user, id, ctx) {
    if (user) await authorizationService.assert(user.id, 'moderation.recommend');
    return generateRecommendations(pool, id, user?.id, ctx?.requestId, Boolean(user));
  },
};

export async function generateRecommendations(db, submissionId, decidedBy = null, requestId = null, manual = false) {
  const sub = await getSubmission(db, submissionId, true);
  const context = await submissionContext(db, sub);
  const current = await approvedRows(db, submissionId, sub.current_version_id);
  const candidates = await eligibleModerators(db, sub, context);
  await db.query(`UPDATE assignment_recommendations SET status='superseded', updated_at=now() WHERE submission_id=$1 AND status='proposed'`, [submissionId]);
  const mapped = [];
  for (const [index, c] of candidates.entries()) {
    const factors = { skills: c.factors.skills, region: c.factors.region, availability: c.factors.availability, workload: c.factors.workload, conflict: c.factors.conflict };
    const score = Object.values(factors).reduce((a, b) => a + Number(b || 0), 0);
    const r = await db.query(
      `INSERT INTO assignment_recommendations (submission_id,candidate_user_id,score,factors,rank,status,decided_by,decided_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,'proposed',$6,$7) RETURNING *`,
      [submissionId, c.id, score, JSON.stringify(factors), index + 1, manual ? decidedBy : null, manual ? new Date().toISOString() : null]
    );
    mapped.push(r.rows[0]);
  }
  if (!mapped.length) await enqueue(db, 'assignment.no_candidate', submissionId, { submissionId });
  return mapped.map((r) => ({
    id: r.id, submissionId: r.submission_id, candidateUserId: r.candidate_user_id, score: Number(r.score),
    factors: r.factors, rank: r.rank, status: r.status, hasConflictOfInterest: false, eligible: true,
  }));
}

export async function eligibleModerators(db, submission, context) {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (u.id, ma.id) u.id, p.display_name, ma.id AS assignment_id, ma.assignment_type, ma.scope, ma.valid_from, ma.valid_to,
       (SELECT COUNT(*)::int FROM review_assignments ra WHERE ra.moderator_id=u.id AND ra.status='active') AS workload,
       (SELECT COUNT(*)::int FROM moderator_availability av WHERE av.user_id=u.id AND now() BETWEEN av.starts_at AND av.ends_at AND av.kind<>'available') AS unavailable
     FROM users u
     JOIN user_roles ur ON ur.user_id=u.id AND (ur.valid_from IS NULL OR ur.valid_from<=now()) AND (ur.valid_to IS NULL OR ur.valid_to>now())
     JOIN roles r ON r.id=ur.role_id AND r.code IN ('moderator_specialized','national_team','national_replacement')
     LEFT JOIN profiles p ON p.user_id=u.id
     LEFT JOIN moderator_assignments ma ON ma.user_id=u.id AND ma.revoked_at IS NULL
       AND (ma.valid_from IS NULL OR ma.valid_from<=now()) AND (ma.valid_to IS NULL OR ma.valid_to>now())
     WHERE u.status='active'
     ORDER BY u.id, ma.id`
  );
  const out = [];
  for (const m of rows) {
    if (await authorizationService.isContributor(m.id, submission, db)) continue;
    const perms = await authorizationService.getEffectivePermissions(m.id);
    if (!perms.some((p) => p.code === 'submission.decide')) continue;
    const scope = m.scope || {};
    const regions = scope.regionIds || scope.regions || [];
    const categories = scope.categories || [];
    if (regions.length && context.regionId && !regions.includes(context.regionId)) continue;
    if (categories.length && context.category && !categories.includes(context.category)) continue;
    const conflict = context.organizationId
      ? Boolean((await db.query(`SELECT 1 FROM organization_memberships WHERE organization_id=$1 AND user_id=$2 AND status='active'`, [context.organizationId, m.id])).rowCount)
      : false;
    out.push({
      id: m.id,
      displayName: m.display_name,
      assignmentType: m.assignment_type || 'specialized',
      scopes: m.scope || {},
      sensitivityMax: m.scope?.sensitivityMax || null,
      activeAssignments: Number(m.workload || 0),
      available: !m.unavailable,
      factors: {
        skills: categories.length ? (context.category && categories.includes(context.category) ? 1 : 0.5) : 0.5,
        region: regions.length && context.regionId && regions.includes(context.regionId) ? 1 : 0.5,
        availability: m.unavailable ? 0 : 1,
        workload: Math.max(0, 1 - Number(m.workload || 0) / 5),
        conflict: conflict ? 1 : 0,
      },
    });
  }
  return out.sort((a, b) => Object.values(b.factors).reduce((x, y) => x + y, 0) - Object.values(a.factors).reduce((x, y) => x + y, 0));
}
