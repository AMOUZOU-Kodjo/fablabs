import express, { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { idempotent } from '../../middlewares/idempotency.js';
import { validate } from '../../middlewares/validate.js';
import { ok, created, noContent, withRequestMeta } from '../../../shared/utils/http.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { pool } from '../../../db/pool.js';
import { randomToken } from '../../../shared/utils/crypto.js';
import { env } from '../../../config/env.js';
import { security } from '../../../config/security.js';
import { audit } from '../../../shared/utils/audit.js';
import { storageService } from '../../../modules/files/storage.service.js';
import { assertFileAccess } from '../../../modules/files/file-access.service.js';
import { writableQuery } from '../../../shared/utils/pagination.js';

const r = Router();

function crossOriginResource(req, res, next) {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}

const ALLOWED_MIME = new Set(['application/pdf','image/png','image/jpeg','image/webp','text/plain','video/mp4']);
const IMAGE_MIME = new Set(['image/png','image/jpeg','image/webp']);
const intentSchema = z.object({ purpose: z.enum(security.purposes.allowed), originalFilename: z.string().min(1), mimeType: z.string().min(1), byteSize: z.number().int().positive(), archiveItemId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional() }).strict();
const completeSchema = z.object({ objectKey: z.string().optional(), publicUrl: z.string().url().optional(), etag: z.string().optional(), sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(), providerPayload: z.record(z.any()).optional() }).strict();

r.post('/upload-intents', requireAuth, idempotent((req) => `files:intent:${req.user.id}`), validate({ body: intentSchema }), asyncHandler(async (req, res) => {
  const { purpose, originalFilename, mimeType, byteSize } = req.body;
  if (!ALLOWED_MIME.has(mimeType)) throw new AppError('MIME_NOT_ALLOWED');
  if (purpose === 'organization_logo' && !IMAGE_MIME.has(mimeType)) throw new AppError('MIME_NOT_ALLOWED');
  if (byteSize > env.MAX_UPLOAD_BYTES) throw new AppError('FILE_TOO_LARGE');
  const provider = storageService.providerForPurpose(purpose);
  const keyPart = randomToken(16);
  const safeName = String(originalFilename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
  const storageKey = `${purpose}/${new Date().getFullYear()}/${keyPart}-${safeName}`;
  const { rows } = await pool.query(
    `INSERT INTO files (storage_provider,storage_key,purpose,original_filename,mime_type,byte_size,sha256,scan_status,access_class,uploaded_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'pending','private',$8) RETURNING *`,
    [provider, storageKey, purpose, originalFilename, mimeType, byteSize, '0'.repeat(64), req.user.id]
  );
  const file = rows[0];
  const intent = await storageService.createIntent({ provider, storageKey, mimeType, byteSize });
  await audit({ actorId: req.user.id, action: 'file.upload_intent', entityType: 'file', entityId: file.id, requestId: req.requestId, details: { provider, configured: intent.configured } });
  return created(res, { fileId: file.id, ...intent }, withRequestMeta(req));
}));

r.put('/:id/upload', requireAuth, express.raw({ type: () => true, limit: env.MAX_UPLOAD_BYTES }), validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM files WHERE id=$1 AND uploaded_by=$2 AND deleted_at IS NULL`, [req.params.id, req.user.id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  const file = rows[0];
  if (!Buffer.isBuffer(req.body) || req.body.length !== Number(file.byte_size)) throw new AppError('SIZE_MISMATCH');
  if (file.storage_provider !== 'r2') throw new AppError('VALIDATION_ERROR', [{ field: 'provider', issue: 'unsupported' }]);
  const result = await storageService.uploadObject(file, req.body, req.get('Content-Type'));
  await audit({ actorId: req.user.id, action: 'file.upload', entityType: 'file', entityId: file.id, requestId: req.requestId, details: { provider: file.storage_provider } });
  return ok(res, { stored: result.stored, etag: result.etag }, withRequestMeta(req));
}));

r.post('/:id/complete', requireAuth, validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }), body: completeSchema }), asyncHandler(async (req, res) => {
  const { rows: found } = await pool.query(`SELECT * FROM files WHERE id=$1 AND uploaded_by=$2 AND deleted_at IS NULL`, [req.params.id, req.user.id]);
  if (!found[0]) throw new AppError('NOT_FOUND');
  const f = found[0];
  let verification;
  try { verification = await storageService.verifyCompletion({ file: f, body: req.body }); }
  catch (e) { throw e instanceof AppError ? e : new AppError('VALIDATION_ERROR', [{ field: 'providerPayload', issue: 'invalid' }]); }
  const publicUrl = verification.publicUrl || req.body.publicUrl || req.body.providerPayload?.secureUrl || null;
  const { rows } = await pool.query(
    `UPDATE files SET scan_status=$2, sha256=$3, verified_at=now(), updated_at=now(), public_url=COALESCE(public_url,$4) WHERE id=$1 RETURNING *`,
    [req.params.id, verification.scanStatus, verification.sha256, publicUrl]
  );
  await audit({ actorId: req.user.id, action: 'file.complete', entityType: 'file', entityId: f.id, requestId: req.requestId, details: { scanStatus: verification.scanStatus } });
  return ok(res, mapFile(rows[0]), withRequestMeta(req));
}));

r.get('/:id', requireAuth, validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) }), asyncHandler(async (req, res) => {
  const f = await assertFileAccess(req.user, req.params.id);
  return ok(res, mapFile(f), withRequestMeta(req));
}));

r.get('/:id/download', crossOriginResource, validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) }), asyncHandler(async (req, res) => {
  const f = await assertFileAccess(req.user, req.params.id);
  await audit({ actorId: req.user?.id || null, action: 'file.download', entityType: 'file', entityId: f.id, requestId: req.requestId, details: { accessClass: f.access_class } });
  const dl = await storageService.getDownloadUrl(f);
  if (typeof dl === 'string') return res.redirect(302, dl);
  return ok(res, { downloadUrl: dl.url, expiresInSeconds: 300 }, withRequestMeta(req));
}));

r.get('/:id/content', requireAuth, crossOriginResource, writableQuery, validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }), query: z.object({ token: z.string().optional() }).passthrough() }), asyncHandler(async (req, res) => {
  const f = await assertFileAccess(req.user, req.params.id);
  if (f.public_url) return res.redirect(302, f.public_url);
  return ok(res, { message: 'File content delivery not configured in this environment', fileId: f.id, storageKey: f.storage_key }, withRequestMeta(req));
}));

r.delete('/:id', requireAuth, validate({ params: z.object({ id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }) }), asyncHandler(async (req, res) => {
  const used = await pool.query(`SELECT 1 FROM archive_item_files af JOIN archive_items a ON a.id=af.archive_item_id WHERE af.file_id=$1 AND a.editorial_status='published'`, [req.params.id]);
  if (used.rowCount) throw new AppError('FILE_IN_PUBLISHED_CONTENT');
  const { rowCount } = await pool.query(`UPDATE files SET deleted_at=now(), updated_at=now() WHERE id=$1 AND uploaded_by=$2 AND deleted_at IS NULL`, [req.params.id, req.user.id]);
  if (!rowCount) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'file.delete', entityType: 'file', entityId: req.params.id, requestId: req.requestId });
  return noContent(res);
}));

function mapFile(f) {
  return { id: f.id, storageProvider: f.storage_provider, storageKey: f.storage_key, purpose: f.purpose, originalFilename: f.original_filename, mimeType: f.mime_type, byteSize: Number(f.byte_size), scanStatus: f.scan_status, accessClass: f.access_class, verifiedAt: f.verified_at, publicUrl: f.public_url };
}

export default r;
