export function safeNextPath(value, fallback = '/') {
  if (typeof value !== 'string') return fallback;
  const candidate = value.trim();
  const hasControlCharacter = [...candidate].some(
    (character) => character.charCodeAt(0) < 32 || character === '\\',
  );
  if (!candidate.startsWith('/') || candidate.startsWith('//') || hasControlCharacter) {
    return fallback;
  }
  try {
    const url = new URL(candidate, 'http://app.local');
    if (url.origin !== 'http://app.local') return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
