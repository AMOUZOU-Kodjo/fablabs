function normalizeText(v) { return v == null ? '' : String(v).trim().replace(/\s+/g, ' ').toLowerCase(); }
function stableJson(v) {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

export function diffPaths(a, b, base = '') {
  const paths = [];
  if (Array.isArray(a) || Array.isArray(b)) {
    if (stableJson(a) !== stableJson(b)) paths.push(base || '$');
    return paths;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) paths.push(...diffPaths(a[k], b[k], base ? `${base}.${k}` : k));
    return paths;
  }
  if (stableJson(a) !== stableJson(b)) paths.push(base || '$');
  return paths;
}

const CRITICAL_PATHS = [
  'sensitivity', 'visibility', 'itemType', 'organizationId', 'regionId', 'locationId', 'category',
  'officialStatus', 'officialSourceRecords', 'publicationAuthorization', 'licenseCode', 'attributionText',
  'reuseAllowed', 'validFrom', 'validTo', 'translations.fr.title', 'translations.fr.summary', 'translations.fr.body',
  'specialized.startedOn', 'specialized.endedOn', 'specialized.budget', 'specialized.status',
  'specialized.docType', 'specialized.documentDate', 'specialized.reference',
  'specialized.manufacturer', 'specialized.modelName',
  'specialized.startsAt', 'specialized.endsAt', 'specialized.registrationUrl', 'specialized.capacity',
];

function isNonMajor(path) {
  if (path === 'fileIds' || path.startsWith('fileIds[')) return false;
  if (path === 'tags' || path.startsWith('tags[')) return true;
  if (path.startsWith('translations.en.')) return true;
  return /^(presentation|metadata|thumbnailRole)\b/.test(path);
}

function isMajorPath(path) {
  const normalized = path.replace(/\[\d+\]/g, '');
  if (isNonMajor(normalized)) return false;
  if (normalized === 'files' || normalized.startsWith('files.')) return true;
  if (CRITICAL_PATHS.some((p) => normalized === p || normalized.startsWith(`${p}.`) || normalized.startsWith(`${p}[`))) return true;
  return true;
}

export function computeMajorChange(_submission, oldPayload = {}, newPayload = {}) {
  const changed = diffPaths(oldPayload || {}, newPayload || {});
  const isMajor = changed.some(isMajorPath) || normalizeText(stableJson(oldPayload)) !== normalizeText(stableJson(newPayload)) && changed.length === 0;
  return { isMajor, changed };
}
