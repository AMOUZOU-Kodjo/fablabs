import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function ensureMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version varchar(32) PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now(),
      checksum varchar(64) NOT NULL
    )
  `);
}

async function up() {
  await ensureMigrationsTable();
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const version = file.split('_')[0];
    const res = await pool.query('SELECT 1 FROM schema_migrations WHERE version = $1', [version]);
    if (res.rowCount > 0) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    const checksum = await sha256(sql);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)', [version, checksum]);
      await client.query('COMMIT');
      console.log(`Applied ${file}`);
    } catch (e) {
      await client.query('ROLLBACK');
      console.error(`Failed ${file}`, e.message);
      process.exitCode = 1;
      throw e;
    } finally {
      client.release();
    }
  }
}

async function sha256(text) {
  const { createHash } = await import('crypto');
  return createHash('sha256').update(text).digest('hex');
}

const cmd = process.argv[2];
if (cmd === 'up') {
  up().then(() => pool.end()).catch(async (e) => { console.error(e); await pool.end(); process.exit(1); });
} else {
  console.log('Usage: node src/db/migrator.js up');
}
