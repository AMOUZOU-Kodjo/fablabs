import { pool } from '../../db/pool.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../shared/errors/app-error.js';
import { pickLang } from '../../shared/utils/lang.js';
import { randomToken } from '../../shared/utils/crypto.js';

const ORG_SORTS = {
  name: 'ot.name',
  createdAt: 'o.created_at',
  verificationStatus: 'o.verification_status',
};

function orgOrderClause(sort) {
  const [field, direction] = String(sort || '').split(':');
  const column = ORG_SORTS[field];
  if (!column) return 'o.created_at DESC, o.id DESC';
  const dir = direction === 'asc' ? 'ASC' : 'DESC';
  return `${column} ${dir} NULLS LAST, o.id ${dir}`;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));
}

function likePattern(value) {
  return `%${String(value).slice(0, 200).replace(/[\\%_]/g, '\\$&')}%`;
}

function numberOrNull(value) {
  return value == null ? null : Number(value);
}

export const organizationsService = {
  async list({ limit, offset, query = {}, lang, acceptLanguage }) {
    const l = pickLang(lang, acceptLanguage).lang;
    const where = ['o.deleted_at IS NULL', 'o.is_published = true'];
    const params = [l];
    if (query.type) { params.push(query.type); where.push(`o.org_type=$${params.length}`); }
    if (query.region) {
      params.push(query.region);
      where.push(isUuid(query.region) ? `r.id=$${params.length}` : `r.code=$${params.length}`);
    }
    if (query.verificationStatus) { params.push(query.verificationStatus); where.push(`o.verification_status=$${params.length}`); }
    if (query.q) { params.push(likePattern(query.q)); where.push(`(ot.name ILIKE $${params.length} OR COALESCE(ot.description,'') ILIKE $${params.length})`); }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const base = `FROM organizations o
      LEFT JOIN locations l ON l.id=o.location_id
      LEFT JOIN regions r ON r.id=l.region_id
      LEFT JOIN LATERAL (
        SELECT name, description, lang FROM organization_translations t
        WHERE t.organization_id=o.id ORDER BY (t.lang=$1) DESC, (t.lang='fr') DESC, t.lang ASC LIMIT 1
      ) ot ON true`;
    const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${whereSql}`, params);
    const { rows } = await pool.query(
      `SELECT o.id,o.slug,o.org_type,o.logo_url,o.verification_status,o.is_published,
              ot.name, ot.description, ot.lang as resolved_lang,
              r.id as region_id, r.code as region_code, r.name_fr as region_name_fr, r.name_en as region_name_en
       ${base} ${whereSql}
       ORDER BY ${orgOrderClause(query.sort)} LIMIT $${params.length+1} OFFSET $${params.length+2}`,
       [...params, limit, offset]
    );
    return {
      total: count.rows[0].total,
      meta: { resolvedLang: l, translationFallback: rows.some((row) => row.resolved_lang !== l) },
      rows: rows.map((row) => mapSummary(row, l)),
    };
  },

  async getById(id, lang, acceptLanguage) {
    return loadDetail(pool, id, lang, acceptLanguage, true);
  },

  async getForEdit(user, id, lang, acceptLanguage) {
    await assertOrgManager(pool, user.id, id);
    return loadDetail(pool, id, lang, acceptLanguage, false);
  },

  async create(user, body) {
    return withTransaction(async (client) => {
      let locationId = null;
      if (body.location?.regionId) locationId = await createLocation(client, body.location);
      const logoUrl = await resolveLogoUrl(client, user.id, body.logoFileId);
      const slug = body.slug || `${slugify(body.translations?.[0]?.name || 'organisation')}-${randomToken(3)}`;
      const { rows } = await client.query(
        `INSERT INTO organizations (slug, org_type, location_id, website, email_public, phone_public, logo_url, is_published)
         VALUES ($1,$2,$3,$4,$5,$6,$7,false) RETURNING *`,
        [slug, body.orgType, locationId, body.website || null, body.emailPublic || null, body.phonePublic || null, logoUrl]
      );
      const org = rows[0];
      for (const t of body.translations || []) {
        await client.query(`INSERT INTO organization_translations (organization_id, lang, name, description) VALUES ($1,$2,$3,$4)`, [org.id, t.lang, t.name, t.description || null]);
      }
      await client.query(
        `INSERT INTO organization_memberships (organization_id,user_id,member_role,is_representative,status,joined_at) VALUES ($1,$2,'owner',true,'active',now())`,
        [org.id, user.id]
      );
      return loadDetail(client, org.id, 'fr', null, false);
    });
  },

  async update(user, id, body) {
    return withTransaction(async (client) => {
      const org = await getOrgOr404(client, id);
      await assertOrgManager(client, user.id, id);
      const fields = []; const values = [id]; let i = 2;
      for (const [k, col] of [['orgType','org_type'],['website','website'],['emailPublic','email_public'],['phonePublic','phone_public']]) {
        if (body[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(body[k]); }
      }
      if (body.location !== undefined) {
        const locationId = body.location ? await createLocation(client, body.location) : null;
        fields.push(`location_id=$${i++}`); values.push(locationId);
      }
      if (body.logoFileId !== undefined) {
        const logoUrl = body.logoFileId ? await resolveLogoUrl(client, user.id, body.logoFileId) : null;
        fields.push(`logo_url=$${i++}`); values.push(logoUrl);
      }
      if (fields.length) await client.query(`UPDATE organizations SET ${fields.join(', ')}, updated_at=now() WHERE id=$1`, values);
      if (body.translations) {
        for (const t of body.translations) {
          await client.query(
            `INSERT INTO organization_translations (organization_id,lang,name,description) VALUES ($1,$2,$3,$4)
             ON CONFLICT (organization_id,lang) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, updated_at=now()`,
            [id, t.lang, t.name, t.description || null]
          );
        }
      }
      return loadDetail(client, id, 'fr', null, false);
    });
  },

  async listMembers(user, orgId, { limit, offset }) {
    await assertOrgManager(pool, user.id, orgId);
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM organization_memberships WHERE organization_id=$1`, [orgId]);
    const { rows } = await pool.query(
      `SELECT m.id,m.user_id,m.member_role,m.is_representative,m.status,m.joined_at,p.display_name
       FROM organization_memberships m LEFT JOIN profiles p ON p.user_id=m.user_id
       WHERE m.organization_id=$1 ORDER BY m.created_at DESC LIMIT $2 OFFSET $3`,
      [orgId, limit, offset]
    );
    return { total: count.rows[0].total, rows: rows.map((r) => ({ id: r.id, userId: r.user_id, displayName: r.display_name, memberRole: r.member_role, isRepresentative: r.is_representative, status: r.status, joinedAt: r.joined_at })) };
  },

  async addMember(user, orgId, body) {
    await assertOrgManager(pool, user.id, orgId);
    if (!body.userId) throw new AppError('VALIDATION_ERROR', [{ field: 'userId', issue: 'required' }]);
    const { rows } = await pool.query(
      `INSERT INTO organization_memberships (organization_id,user_id,member_role,is_representative,status,invited_by)
       VALUES ($1,$2,$3,$4,'active',$5) RETURNING *`,
      [orgId, body.userId, body.memberRole || 'contributor', !!body.isRepresentative, user.id]
    );
    return rows[0];
  },

  async updateMember(user, orgId, membershipId, body) {
    await assertOrgManager(pool, user.id, orgId);
    const fields = []; const values = [membershipId, orgId]; let i = 3;
    for (const [k, col] of [['memberRole','member_role'],['isRepresentative','is_representative'],['status','status']]) {
      if (body[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(body[k]); }
    }
    if (!fields.length) throw new AppError('VALIDATION_ERROR', [{ field: 'body', issue: 'empty' }]);
    const { rows } = await pool.query(`UPDATE organization_memberships SET ${fields.join(', ')}, updated_at=now() WHERE id=$1 AND organization_id=$2 RETURNING *`, values);
    if (!rows[0]) throw new AppError('NOT_FOUND');
    return rows[0];
  },

  async removeMember(user, orgId, membershipId) {
    await assertOrgManager(pool, user.id, orgId);
    const { rowCount } = await pool.query(`UPDATE organization_memberships SET status='revoked', left_at=now(), updated_at=now() WHERE id=$1 AND organization_id=$2`, [membershipId, orgId]);
    if (!rowCount) throw new AppError('NOT_FOUND');
  },

  async listVerificationCases(user, orgId, { limit, offset, status }) {
    await assertOrgManager(pool, user.id, orgId);
    const params = [orgId]; let where = 'WHERE organization_id=$1';
    if (status === 'active') { where += ` AND status IN ('under_review','needs_more_info')`; }
    else if (status) { params.push(status); where += ` AND status=$${params.length}`; }
    const count = await pool.query(`SELECT COUNT(*)::int AS total FROM organization_verification_cases ${where}`, params);
    const { rows } = await pool.query(`SELECT * FROM organization_verification_cases ${where} ORDER BY created_at DESC LIMIT $${params.length+1} OFFSET $${params.length+2}`, [...params, limit, offset]);
    return { total: count.rows[0].total, rows };
  },

  async createVerificationCase(user, orgId, body) {
    await assertOrgManager(pool, user.id, orgId);
    const open = await pool.query(`SELECT 1 FROM organization_verification_cases WHERE organization_id=$1 AND status IN ('under_review','needs_more_info')`, [orgId]);
    if (open.rowCount) throw new AppError('CASE_ALREADY_OPEN');
    const { rows } = await pool.query(
      `INSERT INTO organization_verification_cases (organization_id, submitted_by, status) VALUES ($1,$2,'draft') RETURNING *`,
      [orgId, user.id]
    );
    return rows[0];
  },

  async addTranslation(user, orgId, body) {
    await assertOrgManager(pool, user.id, orgId);
    const exists = await pool.query(`SELECT 1 FROM organization_translations WHERE organization_id=$1 AND lang=$2`, [orgId, body.lang]);
    if (exists.rowCount) throw new AppError('TRANSLATION_EXISTS');
    const { rows } = await pool.query(`INSERT INTO organization_translations (organization_id,lang,name,description) VALUES ($1,$2,$3,$4) RETURNING lang,name,description`, [orgId, body.lang, body.name, body.description || null]);
    return rows[0];
  },
  async updateTranslation(user, orgId, lang, body) {
    await assertOrgManager(pool, user.id, orgId);
    const fields = []; const values = [orgId, lang]; let i = 3;
    if (body.name !== undefined) { fields.push(`name=$${i++}`); values.push(body.name); }
    if (body.description !== undefined) { fields.push(`description=$${i++}`); values.push(body.description); }
    if (!fields.length) throw new AppError('VALIDATION_ERROR', [{ field: 'body', issue: 'empty' }]);
    const { rows } = await pool.query(`UPDATE organization_translations SET ${fields.join(', ')}, updated_at=now() WHERE organization_id=$1 AND lang=$2 RETURNING lang,name,description`, values);
    if (!rows[0]) throw new AppError('NOT_FOUND');
    return rows[0];
  },
  async deleteTranslation(user, orgId, lang) {
    await assertOrgManager(pool, user.id, orgId);
    const { rowCount } = await pool.query(`DELETE FROM organization_translations WHERE organization_id=$1 AND lang=$2`, [orgId, lang]);
    if (!rowCount) throw new AppError('NOT_FOUND');
  },
};

async function getOrgOr404(client, id) {
  const { rows } = await client.query(`SELECT * FROM organizations WHERE id=$1 AND deleted_at IS NULL`, [id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0];
}

async function createLocation(client, location) {
  const { rows } = await client.query(
    `INSERT INTO locations (region_id,address_line,city,postal_code,latitude,longitude) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [location.regionId, location.addressLine || null, location.city || null, location.postalCode || null, location.latitude ?? null, location.longitude ?? null]
  );
  return rows[0].id;
}

async function resolveLogoUrl(client, userId, fileId) {
  if (!fileId) return null;
  const { rows } = await client.query(
    `SELECT id, public_url FROM files WHERE id=$1 AND uploaded_by=$2 AND purpose='organization_logo' AND scan_status='clean' AND deleted_at IS NULL`,
    [fileId, userId]
  );
  if (!rows[0]) throw new AppError('FILE_NOT_CLEAN');
  return rows[0].public_url || `/api/v1/files/${rows[0].id}/download`;
}

async function loadDetail(db, id, lang, acceptLanguage, requirePublished) {
  const l = pickLang(lang, acceptLanguage).lang;
  const { rows } = await db.query(
    `SELECT o.*, r.id as region_id, r.code as region_code, r.name_fr as region_name_fr, r.name_en as region_name_en,
            l.address_line, l.city, l.postal_code, l.latitude, l.longitude
     FROM organizations o
     LEFT JOIN locations l ON l.id=o.location_id
     LEFT JOIN regions r ON r.id=l.region_id
     WHERE o.id=$1 AND o.deleted_at IS NULL ${requirePublished ? 'AND o.is_published=true' : ''}`,
    [id]
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  const org = rows[0];
  const tRes = await db.query(`SELECT lang,name,description FROM organization_translations WHERE organization_id=$1`, [id]);
  const chosen = pickTranslation(tRes.rows, l);
  const resolvedLang = chosen?.lang || l;
  return {
    id: org.id, slug: org.slug, orgType: org.org_type, name: chosen?.name || org.slug,
    description: chosen?.description ?? null,
    logoUrl: org.logo_url, verificationStatus: org.verification_status, isPublished: org.is_published,
    website: org.website, emailPublic: org.email_public, phonePublic: org.phone_public,
    region: org.region_id ? { id: org.region_id, code: org.region_code, name: l === 'en' ? (org.region_name_en || org.region_name_fr) : org.region_name_fr } : null,
    location: org.location_id ? { addressLine: org.address_line, city: org.city, postalCode: org.postal_code, latitude: numberOrNull(org.latitude), longitude: numberOrNull(org.longitude) } : null,
    translations: tRes.rows.map((t) => ({ lang: t.lang, name: t.name, description: t.description })),
    verificationExpiresAt: org.verification_expires_at,
    resolvedLang, translationFallback: chosen ? chosen.lang !== l : false,
  };
}

async function assertOrgManager(db, userId, orgId) {
  const { rows } = await db.query(
    `SELECT 1 FROM organization_memberships WHERE organization_id=$1 AND user_id=$2 AND status='active' AND member_role IN ('owner','staff')`,
    [orgId, userId]
  );
  if (!rows[0]) throw new AppError('PERMISSION_DENIED');
}

function pickTranslation(rows, lang) {
  return rows.find((r) => r.lang === lang) || rows.find((r) => r.lang === 'fr') || rows[0] || null;
}

function mapSummary(r, l) {
  return {
    id: r.id, slug: r.slug, orgType: r.org_type, name: r.name,
    logoUrl: r.logo_url, verificationStatus: r.verification_status, isPublished: r.is_published,
    region: r.region_id ? { id: r.region_id, code: r.region_code, name: l === 'en' ? (r.region_name_en || r.region_name_fr) : r.region_name_fr } : null,
  };
}

function slugify(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 140);
}
