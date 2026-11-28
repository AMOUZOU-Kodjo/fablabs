export function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      for (const item of value) query.append(key, String(item));
    } else {
      query.set(key, String(value));
    }
  }
  const result = query.toString();
  return result ? `?${result}` : '';
}

export function parseInteger(value, fallback = 1) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function filtersFromSearchParams(searchParams, keys = []) {
  const filters = {};
  for (const key of keys) {
    const value = searchParams.get(key);
    if (value !== null && value !== '') filters[key] = value;
  }
  filters.page = parseInteger(searchParams.get('page'), 1);
  filters.pageSize = parseInteger(searchParams.get('pageSize'), 25);
  return filters;
}

export function withoutEmptyValues(values = {}) {
  return Object.fromEntries(
    Object.entries(values).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  );
}
