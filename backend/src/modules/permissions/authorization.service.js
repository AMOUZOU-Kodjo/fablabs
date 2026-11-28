import { pool } from '../../db/pool.js';
import { AppError } from '../../shared/errors/app-error.js';

const SENSITIVITY_ORDER = ['public', 'internal', 'restricted', 'confidential'];

function sensitivityAllowed(max, sensitivity) {
  if (!max) return true;
  const maxIndex = SENSITIVITY_ORDER.indexOf(max);
  const valueIndex = SENSITIVITY_ORDER.indexOf(sensitivity || 'public');
  return maxIndex >= 0 && valueIndex >= 0 && valueIndex <= maxIndex;
}

function matchesScope(permission, context = {}) {
  if (!permission.scope_type || permission.scope_type === 'global') return true;
  const scopeType = permission.scope_type;
  const scopeId = permission.scope_id;
  if (scopeType === 'organization' && (context.organizationId === scopeId || context.scopeId === scopeId)) return true;
  if (scopeType === 'region' && (context.regionId === scopeId || context.scopeId === scopeId)) return true;
  if (scopeType === 'category' && (context.category === scopeId || context.scopeId === scopeId)) return true;
  return false;
}

function matchesModeratorAssignment(assignment, context = {}) {
  const scope = assignment.scope || {};
  const regions = scope.regionIds || scope.regions || [];
  const categories = scope.categories || [];
  if (regions.length && context.regionId && !regions.includes(context.regionId)) return false;
  if (categories.length && context.category && !categories.includes(context.category)) return false;
  if (!sensitivityAllowed(scope.sensitivityMax, context.sensitivity)) return false;
  const actions = scope.actions || scope.permissions || [];
  return !actions.length || actions.includes(assignment.assignment_type) || actions.includes('all');
}

export const authorizationService = {
  async getEffectivePermissions(userId) {
    const { rows } = await pool.query(
      `SELECT DISTINCT p.code, ur.scope_type, ur.scope_id
       FROM user_roles ur
       JOIN roles r ON r.id=ur.role_id
       JOIN role_permissions rp ON rp.role_id=r.id
       JOIN permissions p ON p.id=rp.permission_id
       WHERE ur.user_id=$1 AND (ur.valid_from IS NULL OR ur.valid_from <= now()) AND (ur.valid_to IS NULL OR ur.valid_to > now())`,
      [userId]
    );
    return rows;
  },

  async getActiveRoles(userId) {
    const { rows } = await pool.query(
      `SELECT r.code, ur.scope_type, ur.scope_id, ur.valid_from, ur.valid_to
       FROM user_roles ur JOIN roles r ON r.id=ur.role_id
       WHERE ur.user_id=$1 AND (ur.valid_from IS NULL OR ur.valid_from <= now()) AND (ur.valid_to IS NULL OR ur.valid_to > now())`,
      [userId]
    );
    return rows;
  },

  async hasPermission(userId, code, context = {}) {
    if (!userId) return false;
    const roles = await this.getActiveRoles(userId);
    if (roles.some((r) => r.code === 'superadmin') && code !== 'archive.read:explicit') return true;
    const perms = await this.getEffectivePermissions(userId);
    if (perms.some((p) => p.code === code && matchesScope(p, context))) return true;
    if (['submission.decide', 'submission.read:assigned', 'submission.approve:dual_second', 'submission.publish'].includes(code)) {
      const { rows } = await pool.query(
        `SELECT * FROM moderator_assignments
         WHERE user_id=$1 AND revoked_at IS NULL AND (valid_from IS NULL OR valid_from <= now()) AND (valid_to IS NULL OR valid_to > now())`,
        [userId]
      );
      if (rows.some((a) => matchesModeratorAssignment(a, context))) return true;
    }
    return false;
  },

  async hasAny(userId, codes = [], context = {}) {
    for (const code of codes) if (await this.hasPermission(userId, code, context)) return true;
    return false;
  },

  async assert(userId, code, opts = {}) {
    const ok = await this.hasPermission(userId, code, opts.context);
    if (!ok) throw opts.notFoundOnDeny ? new AppError('NOT_FOUND') : new AppError('PERMISSION_DENIED');
  },

  async isContributor(userId, submission, db = pool) {
    if (!userId) return false;
    if (submission.submitter_id === userId) return true;
    const { rows } = await db.query(
      `SELECT 1 FROM content_versions cv
       WHERE cv.archive_item_id=$1 AND cv.created_by=$2
       UNION
       SELECT 1 FROM project_contributors pc
       JOIN projects p ON p.archive_item_id=pc.project_id AND pc.user_id=$2
       WHERE p.archive_item_id=$1
       UNION
       SELECT 1 FROM archive_item_files af JOIN files f ON f.id=af.file_id
       WHERE af.archive_item_id=$1 AND f.uploaded_by=$2
       LIMIT 1`,
      [submission.archive_item_id, userId]
    );
    return rows.length > 0;
  },

  async buildContext(submission, db = pool) {
    const { rows } = await db.query(
      `SELECT a.id, a.organization_id, a.sensitivity, a.visibility, a.editorial_status, a.official_status,
              r.id as region_id, em.category
       FROM archive_items a
       LEFT JOIN locations l ON l.id=a.location_id
       LEFT JOIN regions r ON r.id=l.region_id
       LEFT JOIN equipment_models em ON em.archive_item_id=a.id
       WHERE a.id=$1`,
      [submission.archive_item_id]
    );
    const a = rows[0] || {};
    return {
      organizationId: a.organization_id,
      regionId: a.region_id,
      category: a.category,
      sensitivity: a.sensitivity,
      visibility: a.visibility,
      archiveStatus: a.editorial_status,
      officialStatus: a.official_status,
    };
  },

  async canReadSubmission(user, submission, db = pool) {
    if (!user) return false;
    if (submission.submitter_id === user.id) return true;
    const context = await this.buildContext(submission, db);
    if (context.sensitivity === 'restricted' || context.sensitivity === 'confidential') {
      if (!(await this.hasPermission(user.id, 'archive.read:explicit', context))) return false;
    }
    const { rows: assignment } = await db.query(
      `SELECT 1 FROM review_assignments WHERE submission_id=$1 AND moderator_id=$2 AND status='active'`,
      [submission.id, user.id]
    );
    if (assignment.length) return true;
    if (submission.assigned_moderator_id === user.id) return true;
    if (context.organizationId) {
      const { rows: membership } = await db.query(
        `SELECT 1 FROM organization_memberships WHERE organization_id=$1 AND user_id=$2 AND status='active'`,
        [context.organizationId, user.id]
      );
      if (membership.length && (await this.hasPermission(user.id, 'archive.read:organization', context))) return true;
    }
    return this.hasPermission(user.id, 'submission.read:detail', context);
  },

  async canDecideSubmission(user, submission, db = pool, second = false) {
    if (!user) return false;
    if (await this.isContributor(user.id, submission, db)) return false;
    if (!['submitted', 'in_review', 'corrections_requested'].includes(submission.editorial_status)) return false;
    const context = await this.buildContext(submission, db);
    if (await this.hasPermission(user.id, 'moderation.assign.override', context)) return true;
    const required = second ? 'submission.approve:dual_second' : 'submission.decide';
    if (!(await this.hasPermission(user.id, required, context))) return false;
    const { rows } = await db.query(
      `SELECT 1 FROM review_assignments WHERE submission_id=$1 AND moderator_id=$2 AND status='active'`,
      [submission.id, user.id]
    );
    if (!rows.length && submission.assigned_moderator_id !== user.id) return false;
    return true;
  },

  async canAccessArchive(user, archive, db = pool) {
    if (archive.deleted_at) return false;
    if (archive.editorial_status === 'published' && archive.visibility === 'public' && archive.sensitivity === 'public') return true;
    if (!user) return false;
    if (archive.created_by === user.id) return true;
    const context = {
      organizationId: archive.organization_id,
      sensitivity: archive.sensitivity,
      visibility: archive.visibility,
      archiveStatus: archive.editorial_status,
    };
    if (archive.sensitivity === 'restricted' || archive.sensitivity === 'confidential') {
      return this.hasPermission(user.id, 'archive.read:explicit', context);
    }
    if (archive.visibility === 'organization' && archive.organization_id) {
      const { rows } = await db.query(
        `SELECT 1 FROM organization_memberships WHERE organization_id=$1 AND user_id=$2 AND status='active'`,
        [archive.organization_id, user.id]
      );
      if (rows.length) return true;
    }
    if (archive.visibility === 'authenticated') return true;
    return this.hasPermission(user.id, 'submission.read:detail', context);
  },
};

export { sensitivityAllowed, matchesScope, matchesModeratorAssignment };
