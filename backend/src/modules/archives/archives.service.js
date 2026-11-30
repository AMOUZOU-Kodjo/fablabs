import { pool } from '../../db/pool.js';
import { withTransaction } from '../../db/transaction.js';
import { AppError } from '../../shared/errors/app-error.js';
import { pickLang } from '../../shared/utils/lang.js';

const ARCHIVE_SORTS = {
  publicationDate: 'a.publication_date',
  title: 't.title',
  createdAt: 'a.created_at',
  updatedAt: 'a.updated_at',
};

function orderClause(sort, fallback) {
  const [field, direction] = String(sort || '').split(':');
  const column = ARCHIVE_SORTS[field];
  if (!column) return fallback;
  const dir = direction === 'asc' ? 'ASC' : 'DESC';
  return `${column} ${dir} NULLS LAST, a.id ${dir}`;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));
}

function likePattern(value) {
  return `%${String(value).slice(0, 200).replace(/[\\%_]/g, '\\$&')}%`;
}

function regionDto(r, lang) {
  if (!r?.region_id) return null;
  return { id: r.region_id, code: r.region_code, name: lang === 'en' ? (r.name_en || r.name_fr) : r.name_fr };
}

function organizationDto(r) {
  if (!r?.org_id) return null;
  return { id: r.org_id, name: r.org_name, slug: r.org_slug };
}

function mapSummary(r, lang) {
  const resolvedLang = r.resolved_lang || lang;
  return {
    id: r.id, itemType: r.item_type, title: r.title, summary: r.summary,
    sensitivity: r.sensitivity, visibility: r.visibility, editorialStatus: r.editorial_status, officialStatus: r.official_status,
    publicationDate: r.publication_date,
    organization: organizationDto(r),
    region: regionDto(r, lang),
    thumbnailUrl: r.thumbnail_url || null,
    resolvedLang, translationFallback: resolvedLang !== lang,
  };
}

export function mapSpecialized(archiveItemId, itemType, row, contributors = []) {
  if (!row) return null;
  const base = { archiveItemId: row.archive_item_id || archiveItemId };
  if (itemType === 'project') {
    return {
      ...base,
      startedOn: row.started_on || null,
      endedOn: row.ended_on || null,
      budget: row.budget == null ? null : Number(row.budget),
      currency: row.currency || null,
      status: row.status || null,
      contributors: contributors.map((c) => ({
        id: c.id, userId: c.user_id || null, externalName: c.external_name || null,
        roleLabel: c.role_label || null, isPrimary: Boolean(c.is_primary),
      })),
    };
  }
  if (itemType === 'document') {
    return { ...base, docType: row.doc_type || null, pages: row.pages == null ? null : Number(row.pages), languagePrimary: row.language_primary || null };
  }
  if (itemType === 'equipment') {
    return { ...base, manufacturer: row.manufacturer || null, modelName: row.model_name, category: row.category, technicalSpecs: row.technical_specs || null };
  }
  if (itemType === 'event') {
    return { ...base, startsAt: row.starts_at, endsAt: row.ends_at || null, eventFormat: row.event_format || null, registrationUrl: row.registration_url || null, capacity: row.capacity == null ? null : Number(row.capacity) };
  }
  return null;
}

export async function loadPublicArchive(db, archiveItemId, lang, acceptLanguage) {
  const l = pickLang(lang, acceptLanguage).lang;
  const { rows } = await db.query(
    `SELECT a.*, t.title, t.summary, t.lang as resolved_lang
     FROM archive_items a
     LEFT JOIN LATERAL (
       SELECT title,summary,lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
       ORDER BY (tr.lang=$2) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
     ) t ON true
     WHERE a.id=$1 AND a.deleted_at IS NULL`,
    [archiveItemId, l]
  );
  const archive = rows[0];
  if (!archive || archive.editorial_status !== 'published' || archive.visibility !== 'public' || archive.sensitivity !== 'public') throw new AppError('NOT_FOUND');
  const resolvedLang = archive.resolved_lang || l;
  return { archive, lang: l, resolvedLang, translationFallback: resolvedLang !== l };
}

async function loadSpecialized(db, archiveItemId, itemType) {
  if (itemType === 'project') {
    const { rows } = await db.query(`SELECT * FROM projects WHERE archive_item_id=$1`, [archiveItemId]);
    const contributors = await db.query(`SELECT id,user_id,external_name,role_label,is_primary FROM project_contributors WHERE project_id=$1 ORDER BY is_primary DESC, created_at ASC`, [archiveItemId]);
    return mapSpecialized(archiveItemId, itemType, rows[0], contributors.rows);
  }
  if (itemType === 'document') {
    const { rows } = await db.query(`SELECT * FROM documents WHERE archive_item_id=$1`, [archiveItemId]);
    return mapSpecialized(archiveItemId, itemType, rows[0]);
  }
  if (itemType === 'equipment') {
    const { rows } = await db.query(`SELECT * FROM equipment_models WHERE archive_item_id=$1`, [archiveItemId]);
    return mapSpecialized(archiveItemId, itemType, rows[0]);
  }
  if (itemType === 'event') {
    const { rows } = await db.query(`SELECT * FROM events WHERE archive_item_id=$1`, [archiveItemId]);
    return mapSpecialized(archiveItemId, itemType, rows[0]);
  }
  return null;
}


async function archivePayloadSnapshot(client, archiveId) {
  const { rows } = await client.query(`SELECT * FROM archive_items WHERE id=$1`, [archiveId]);
  const archive = rows[0];
  const translations = (await client.query(`SELECT lang,title,summary,body,tags FROM archive_item_translations WHERE archive_item_id=$1`, [archiveId])).rows;
  const files = (await client.query(`SELECT file_id,role FROM archive_item_files WHERE archive_item_id=$1 ORDER BY added_at ASC`, [archiveId])).rows;
  const auth = (await client.query(`SELECT license_code,attribution_text,reuse_allowed,valid_from,valid_to FROM publication_authorizations WHERE archive_item_id=$1 ORDER BY created_at DESC LIMIT 1`, [archiveId])).rows[0] || null;
  return {
    translations: translations.map((t) => ({ ...t, tags: t.tags || [] })),
    fileIds: files.map((f) => f.file_id),
    fileRoles: files.reduce((acc, f) => ({ ...acc, [f.file_id]: f.role }), {}),
    sensitivity: archive?.sensitivity,
    visibility: archive?.visibility,
    officialStatus: archive?.official_status,
    publicationAuthorization: auth,
  };
}

async function upsertPublicationAuthorization(client, archiveId, body, userId) {
  const hasRights = body.licenseCode !== undefined || body.attributionText !== undefined || body.reuseAllowed !== undefined || body.validFrom !== undefined || body.validTo !== undefined;
  if (!hasRights) return;
  await client.query(
    `INSERT INTO publication_authorizations (archive_item_id,license_code,attribution_text,reuse_allowed,valid_from,valid_to,created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [archiveId, body.licenseCode || null, body.attributionText || null, body.reuseAllowed ?? false, body.validFrom || null, body.validTo || null, userId]
  );
}

async function attachFiles(client, archiveId, fileIds, userId) {
  if (!Array.isArray(fileIds)) return;
  for (const fileId of fileIds) {
    if (!fileId) continue;
    const file = (await client.query(`SELECT id, scan_status, deleted_at FROM files WHERE id=$1`, [fileId])).rows[0];
    if (!file || file.deleted_at) throw new AppError('NOT_FOUND', [{ field: 'fileIds', issue: 'file_not_found' }]);
    if (file.scan_status !== 'clean') throw new AppError('FILE_NOT_CLEAN');
    await client.query(
      `INSERT INTO archive_item_files (archive_item_id,file_id,role,added_by)
       VALUES ($1,$2,'attachment',$3)
       ON CONFLICT (archive_item_id,file_id) DO NOTHING`,
      [archiveId, fileId, userId]
    );
  }
}
export const archivesService = {
  async list({ limit, offset, query = {}, lang, acceptLanguage }) {
    const l = pickLang(lang, acceptLanguage).lang;
    const params = [l];
    const where = [`a.deleted_at IS NULL`, `a.editorial_status='published'`, `a.visibility='public'`, `a.sensitivity='public'`];
    if (query.type) { params.push(query.type); where.push(`a.item_type=$${params.length}`); }
    if (query.region) {
      params.push(query.region);
      where.push(isUuid(query.region) ? `r.id=$${params.length}` : `r.code=$${params.length}`);
    }
    if (query.organization) { params.push(query.organization); where.push(`a.organization_id=$${params.length}::uuid`); }
    if (query.category) { params.push(query.category); where.push(`em.category=$${params.length}`); }
    if (query.dateFrom) { params.push(query.dateFrom); where.push(`a.publication_date >= $${params.length}::date`); }
    if (query.dateTo) { params.push(query.dateTo); where.push(`a.publication_date < ($${params.length}::date + INTERVAL '1 day')`); }
    if (query.q) { params.push(likePattern(query.q)); where.push(`(t.title ILIKE $${params.length} OR t.summary ILIKE $${params.length} OR COALESCE(t.body,'') ILIKE $${params.length})`); }
    const base = `FROM archive_items a
      LEFT JOIN organizations o ON o.id=a.organization_id
      LEFT JOIN locations loc ON loc.id=a.location_id
      LEFT JOIN regions r ON r.id=loc.region_id
      LEFT JOIN equipment_models em ON em.archive_item_id=a.id
      LEFT JOIN LATERAL (
        SELECT title, summary, body, lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
        ORDER BY (tr.lang=$1) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
      ) t ON true
      LEFT JOIN LATERAL (
        SELECT COALESCE(f.public_url, '/api/v1/files/' || f.id::text || '/download') AS public_url FROM archive_item_files af JOIN files f ON f.id=af.file_id
        WHERE af.archive_item_id=a.id AND f.deleted_at IS NULL AND f.scan_status='clean'
          AND f.mime_type LIKE 'image/%'
        ORDER BY (af.role='thumbnail') DESC, (af.role='main') DESC, af.added_at DESC LIMIT 1
      ) th ON true`;
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${whereSql}`, params);
    const { rows } = await pool.query(
      `SELECT a.id,a.item_type,a.sensitivity,a.visibility,a.editorial_status,a.official_status,a.publication_date,
              t.title,t.summary,t.lang as resolved_lang,th.public_url as thumbnail_url,
              o.id as org_id, o.slug as org_slug,
              (SELECT ot.name FROM organization_translations ot WHERE ot.organization_id=o.id
               ORDER BY (ot.lang=$1) DESC, (ot.lang='fr') DESC, ot.lang ASC LIMIT 1) as org_name,
              r.id as region_id, r.code as region_code, r.name_fr, r.name_en
       ${base} ${whereSql}
       ORDER BY ${orderClause(query.sort, 'a.publication_date DESC NULLS LAST, a.created_at DESC, a.id DESC')}
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      total: count.rows[0].total,
      meta: { resolvedLang: l, translationFallback: rows.some((row) => row.resolved_lang !== l) },
      rows: rows.map((row) => mapSummary(row, l)),
    };
  },

  async getById(id, lang, user, acceptLanguage, db = pool) {
    const l = pickLang(lang, acceptLanguage).lang;
    const { rows } = await db.query(
      `SELECT a.*, t.title,t.summary,t.body,t.tags,t.lang as resolved_lang,th.public_url as thumbnail_url,
              o.id as org_id, o.slug as org_slug,
              (SELECT ot.name FROM organization_translations ot WHERE ot.organization_id=o.id
               ORDER BY (ot.lang=$2) DESC, (ot.lang='fr') DESC, ot.lang ASC LIMIT 1) as org_name,
              r.id as region_id, r.code as region_code, r.name_fr, r.name_en
       FROM archive_items a
       LEFT JOIN organizations o ON o.id=a.organization_id
       LEFT JOIN locations loc ON loc.id=a.location_id
       LEFT JOIN regions r ON r.id=loc.region_id
       LEFT JOIN LATERAL (
         SELECT title,summary,body,tags,lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
         ORDER BY (tr.lang=$2) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
       ) t ON true
        LEFT JOIN LATERAL (
          SELECT COALESCE(f.public_url, '/api/v1/files/' || f.id::text || '/download') AS public_url
          FROM archive_item_files af JOIN files f ON f.id=af.file_id
          WHERE af.archive_item_id=a.id AND f.deleted_at IS NULL AND f.scan_status='clean'
            AND f.mime_type LIKE 'image/%'
          ORDER BY (af.role='thumbnail') DESC, (af.role='main') DESC, af.added_at DESC LIMIT 1
        ) th ON true
       WHERE a.id=$1 AND a.deleted_at IS NULL`,
      [id, l]
    );
    if (!rows[0]) throw new AppError('NOT_FOUND');
    const a = rows[0];
    if (a.editorial_status !== 'published' || a.visibility !== 'public') {
      if (!user || user.id !== a.created_by) throw new AppError('NOT_FOUND');
    }
    const tRes = await db.query(`SELECT lang,title,summary,body,tags FROM archive_item_translations WHERE archive_item_id=$1`, [id]);
    const chosen = tRes.rows.find((t) => t.lang === l) || tRes.rows.find((t) => t.lang === 'fr') || tRes.rows[0] || null;
    const fileRes = await db.query(
      `SELECT af.role,f.id,f.original_filename,f.mime_type,f.byte_size,f.scan_status,f.public_url
       FROM archive_item_files af JOIN files f ON f.id=af.file_id
        WHERE af.archive_item_id=$1 AND f.deleted_at IS NULL AND f.scan_status='clean'
       ORDER BY (af.role='main') DESC, af.added_at ASC`,
      [id]
    );
    const authRes = await db.query(`SELECT license_code,attribution_text,reuse_allowed,valid_from,valid_to FROM publication_authorizations WHERE archive_item_id=$1 ORDER BY created_at DESC LIMIT 1`, [id]);
    const specialized = await loadSpecialized(db, id, a.item_type);
    const resolvedLang = chosen?.lang || l;
    const summary = mapSummary({ ...a, resolved_lang: resolvedLang }, l);
    const auth = authRes.rows[0];
    return {
      ...summary,
      title: chosen?.title || a.title || null,
      summary: chosen?.summary ?? a.summary ?? null,
      translations: tRes.rows.map((t) => ({ lang: t.lang, title: t.title, summary: t.summary, body: t.body, tags: t.tags || [] })),
      files: fileRes.rows.map((f) => ({
        id: f.id, role: f.role, originalFilename: f.original_filename, mimeType: f.mime_type,
        byteSize: Number(f.byte_size), scanStatus: f.scan_status, downloadUrl: f.public_url || `/api/v1/files/${f.id}/download`,
      })),
      publicationAuthorization: auth ? {
        licenseCode: auth.license_code, attributionText: auth.attribution_text,
        reuseAllowed: Boolean(auth.reuse_allowed), validFrom: auth.valid_from, validTo: auth.valid_to,
      } : null,
      specialized,
      currentVersionId: a.current_version_id || null,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
      resolvedLang,
      translationFallback: chosen ? chosen.lang !== l : false,
    };
  },

  async createDraft(user, body) {
    if (!body.itemType) throw new AppError('VALIDATION_ERROR', [{ field: 'itemType', issue: 'required' }]);
    if (!Array.isArray(body.translations) || body.translations.length < 1) throw new AppError('VALIDATION_ERROR', [{ field: 'translations', issue: 'required' }]);
    return withTransaction(async (client) => {
      const itemRes = await client.query(
        `INSERT INTO archive_items (item_type,organization_id,location_id,created_by,sensitivity,visibility,editorial_status,official_status)
         VALUES ($1,$2,$3,$4,$5,$6,'draft','none') RETURNING *`,
        [body.itemType, body.organizationId || null, body.locationId || null, user.id, body.sensitivity || 'public', body.visibility || 'public']
      );
      const item = itemRes.rows[0];
      for (const t of body.translations) {
        await client.query(`INSERT INTO archive_item_translations (archive_item_id,lang,title,summary,body,tags) VALUES ($1,$2,$3,$4,$5,$6)`,
          [item.id, t.lang, t.title, t.summary || null, t.body || null, t.tags || []]);
      }
      await upsertPublicationAuthorization(client, item.id, body, user.id);
      await attachFiles(client, item.id, body.fileIds, user.id);
      const payload = await archivePayloadSnapshot(client, item.id);
      const vRes = await client.query(
        `INSERT INTO content_versions (archive_item_id, version_number, payload, is_major_change, created_by)
         VALUES ($1,1,$2::jsonb,true,$3) RETURNING *`,
        [item.id, JSON.stringify(payload), user.id]
      );
      await client.query(`UPDATE archive_items SET current_version_id=$2, updated_at=now() WHERE id=$1`, [item.id, vRes.rows[0].id]);
      return this.getById(item.id, 'fr', user, undefined, client);
    });
  },

  async updateDraft(user, id, body) {
    return withTransaction(async (client) => {
      const { rows } = await client.query(`SELECT * FROM archive_items WHERE id=$1 AND deleted_at IS NULL`, [id]);
      if (!rows[0]) throw new AppError('NOT_FOUND');
      const a = rows[0];
      if (a.created_by !== user.id) throw new AppError('PERMISSION_DENIED');
      if (!['draft', 'corrections_requested'].includes(a.editorial_status)) throw new AppError('INVALID_TRANSITION');
      const fields = []; const values = [id]; let i = 2;
      for (const [k, col] of [['sensitivity','sensitivity'],['visibility','visibility'],['organizationId','organization_id'],['locationId','location_id']]) {
        if (body[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(body[k]); }
      }
      if (fields.length) await client.query(`UPDATE archive_items SET ${fields.join(', ')}, updated_at=now() WHERE id=$1`, values);
      if (Array.isArray(body.translations)) {
        for (const t of body.translations) {
          await client.query(
            `INSERT INTO archive_item_translations (archive_item_id,lang,title,summary,body,tags) VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (archive_item_id,lang) DO UPDATE SET title=EXCLUDED.title, summary=EXCLUDED.summary, body=EXCLUDED.body, tags=EXCLUDED.tags, updated_at=now()`,
            [id, t.lang, t.title, t.summary || null, t.body || null, t.tags || []]
          );
        }
      }
      await upsertPublicationAuthorization(client, id, body, user.id);
      await attachFiles(client, id, body.fileIds, user.id);
      return this.getById(id, 'fr', user, undefined, client);
    });
  },

  async addTranslation(user, id, body) {
    await assertOwner(pool, user, id);
    const ex = await pool.query(`SELECT 1 FROM archive_item_translations WHERE archive_item_id=$1 AND lang=$2`, [id, body.lang]);
    if (ex.rowCount) throw new AppError('TRANSLATION_EXISTS');
    const { rows } = await pool.query(`INSERT INTO archive_item_translations (archive_item_id,lang,title,summary,body,tags) VALUES ($1,$2,$3,$4,$5,$6) RETURNING lang,title,summary,body,tags`, [id, body.lang, body.title, body.summary || null, body.body || null, body.tags || []]);
    return rows[0];
  },
  async updateTranslation(user, id, lang, body) {
    await assertOwner(pool, user, id);
    const fields = []; const values = [id, lang]; let i = 3;
    for (const [k, col] of [['title','title'],['summary','summary'],['body','body'],['tags','tags']]) {
      if (body[k] !== undefined) { fields.push(`${col}=$${i++}`); values.push(body[k]); }
    }
    if (!fields.length) throw new AppError('VALIDATION_ERROR', [{ field: 'body', issue: 'empty' }]);
    const { rows } = await pool.query(`UPDATE archive_item_translations SET ${fields.join(', ')}, updated_at=now() WHERE archive_item_id=$1 AND lang=$2 RETURNING lang,title,summary,body,tags`, values);
    if (!rows[0]) throw new AppError('NOT_FOUND');
    return rows[0];
  },
  async deleteTranslation(user, id, lang) {
    await assertOwner(pool, user, id);
    const { rowCount } = await pool.query(`DELETE FROM archive_item_translations WHERE archive_item_id=$1 AND lang=$2`, [id, lang]);
    if (!rowCount) throw new AppError('NOT_FOUND');
  },
};

async function assertOwner(db, user, archiveId) {
  const { rows } = await db.query(`SELECT created_by FROM archive_items WHERE id=$1`, [archiveId]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  if (rows[0].created_by !== user.id) throw new AppError('PERMISSION_DENIED');
}
