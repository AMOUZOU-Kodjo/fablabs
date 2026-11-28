import fs from 'node:fs';
import path from 'node:path';

const localesDir = path.resolve('src/i18n/locales');
const files = ['fr.json', 'en.json'];
const data = Object.fromEntries(
  files.map((file) => [file, JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'))]),
);

function flatten(value, prefix = '', out = new Set()) {
  for (const [key, child] of Object.entries(value || {})) {
    const pathKey = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object' && !Array.isArray(child)) flatten(child, pathKey, out);
    else out.add(pathKey);
  }
  return out;
}

const frKeys = flatten(data['fr.json']);
const enKeys = flatten(data['en.json']);
const missingInEn = [...frKeys].filter((key) => !enKeys.has(key));
const missingInFr = [...enKeys].filter((key) => !frKeys.has(key));

if (missingInEn.length || missingInFr.length) {
  console.error('i18n key mismatch');
  if (missingInEn.length) console.error(`Missing in en: ${missingInEn.join(', ')}`);
  if (missingInFr.length) console.error(`Missing in fr: ${missingInFr.join(', ')}`);
  process.exit(1);
}

console.log(`i18n OK: ${frKeys.size} keys in FR/EN`);
