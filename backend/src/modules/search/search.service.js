import { pool } from '../../db/pool.js';
import { pickLang } from '../../shared/utils/lang.js';

const SEARCH_SORTS = {
  relevance: 'a.publication_date',
  publicationDate: 'a.publication_date',
  title: 't.title',
};

function orderClause(sort) {
  const [field, direction] = String(sort || '').split(':');
  const column = SEARCH_SORTS[field];
  if (!column) return 'a.publication_date DESC NULLS LAST, a.created_at DESC, a.id DESC';
  const dir = direction === 'asc' ? 'ASC' : 'DESC';
  return `${column} ${dir} NULLS LAST, a.id ${dir}`;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));
}

function likePattern(value) {
  return `%${String(value).slice(0, 200).replace(/[\\%_]/g, '\\$&')}%`;
}

export const searchService = {
  async search({ q, type, region, organization, category, dateFrom, dateTo, sort, limit, offset, lang, acceptLanguage }) {
    const l = pickLang(lang, acceptLanguage).lang;
    const params = [l];
    const where = [`a.deleted_at IS NULL`, `a.editorial_status='published'`, `a.visibility='public'`, `a.sensitivity='public'`];
    if (q) { params.push(likePattern(q)); where.push(`(t.title ILIKE $${params.length} OR t.summary ILIKE $${params.length} OR COALESCE(t.body,'') ILIKE $${params.length})`); }
    else where.push(`(t.title IS NOT NULL OR t.summary IS NOT NULL)`);
    if (type) { params.push(type); where.push(`a.item_type=$${params.length}`); }
    if (region) {
      params.push(region);
      where.push(isUuid(region) ? `r.id=$${params.length}` : `r.code=$${params.length}`);
    }
    if (organization) { params.push(organization); where.push(`a.organization_id=$${params.length}::uuid`); }
    if (category) { params.push(category); where.push(`em.category=$${params.length}`); }
    if (dateFrom) { params.push(dateFrom); where.push(`a.publication_date >= $${params.length}::date`); }
    if (dateTo) { params.push(dateTo); where.push(`a.publication_date < ($${params.length}::date + INTERVAL '1 day')`); }
    const base = `FROM archive_items a
      LEFT JOIN organizations o ON o.id=a.organization_id
      LEFT JOIN locations loc ON loc.id=a.location_id
      LEFT JOIN regions r ON r.id=loc.region_id
      LEFT JOIN equipment_models em ON em.archive_item_id=a.id
      LEFT JOIN LATERAL (
        SELECT title,summary,body,tags,lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
        ORDER BY (tr.lang=$1) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
      ) t ON true`;
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${whereSql}`, params);
    const { rows } = await pool.query(
      `SELECT a.id,a.item_type,a.publication_date,t.title,t.summary,t.tags,t.lang as resolved_lang,
              o.id as org_id,
              (SELECT ot.name FROM organization_translations ot WHERE ot.organization_id=o.id
               ORDER BY (ot.lang=$1) DESC, (ot.lang='fr') DESC, ot.lang ASC LIMIT 1) as org_name,
              r.id as region_id, r.code as region_code, r.name_fr, r.name_en
       ${base} ${whereSql}
       ORDER BY ${orderClause(sort)} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    );
    return {
      total: count.rows[0].total,
      searchMode: 'postgres',
      degraded: true,
      resolvedLang: l,
      translationFallback: rows.some((row) => row.resolved_lang !== l),
      rows: rows.map((row) => {
        const resolvedLang = row.resolved_lang || l;
        return {
          archiveItemId: row.id,
          title: row.title,
          summary: row.summary || null,
          itemType: row.item_type,
          region: row.region_id ? { id: row.region_id, code: row.region_code, name: l === 'en' ? (row.name_en || row.name_fr) : row.name_fr } : null,
          organization: row.org_id ? { id: row.org_id, name: row.org_name } : null,
          tags: row.tags || [],
          publicationDate: row.publication_date,
          resolvedLang,
          translationFallback: resolvedLang !== l,
        };
      }),
    };
  },
  async suggest(q, limit = 10) {
    const { rows } = await pool.query(
      `SELECT DISTINCT t.title
       FROM archive_item_translations t JOIN archive_items a ON a.id=t.archive_item_id
       WHERE a.deleted_at IS NULL AND a.editorial_status='published' AND a.visibility='public' AND a.sensitivity='public'
         AND t.title ILIKE $1
       ORDER BY t.title ASC LIMIT $2`,
      [likePattern(q), limit]
    );
    return rows.map((row) => row.title);
  }
};
