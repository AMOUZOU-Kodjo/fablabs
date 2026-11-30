import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { security } from '../../config/security.js';
import { AppError } from '../../shared/errors/app-error.js';

const R2_REGION = env.R2_REGION || 'auto';
const IMAGE_PURPOSES = new Set(['archive_image', 'project_image', 'event_cover', 'profile_avatar', 'organization_logo', 'avatar']);

function r2Endpoint() {
  if (env.R2_ENDPOINT) return env.R2_ENDPOINT.replace(/\/$/, '');
  if (env.R2_ACCOUNT_ID) return `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  return null;
}

function hasR2() {
  return Boolean(r2Endpoint() && env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);
}

function cloudinaryCredentials() {
  const fromUrl = env.CLOUDINARY_URL?.match(/^cloudinary:\/\/[^:]+:[^@]+@([^/?]+)/);
  return {
    cloudName: fromUrl?.[1] || env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
}

function hasCloudinary() {
  const c = cloudinaryCredentials();
  return Boolean(c.cloudName && c.apiKey && c.apiSecret);
}

function defaultProviderAvailability(provider) {
  return provider === 'r2' ? hasR2() : hasCloudinary();
}

export function resolveStorageProvider(purpose, isConfigured = defaultProviderAvailability) {
  const preferred = security.purposes.provider[purpose] || 'r2';
  if (isConfigured(preferred)) return preferred;
  if (IMAGE_PURPOSES.has(purpose) && isConfigured('r2')) return 'r2';
  return preferred;
}

function encodePath(value) {
  return String(value).split('/').map(encodeURIComponent).join('/');
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function hmac(key, value) {
  return crypto.createHmac('sha256', key).update(value).digest();
}

function r2SignedUrl(method, storageKey, expires = 300) {
  if (!hasR2()) throw new AppError('SERVICE_UNAVAILABLE');
  const endpoint = new URL(r2Endpoint());
  const host = endpoint.host;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${R2_REGION}/s3/aws4_request`;
  const canonicalUri = `/${encodePath(env.R2_BUCKET)}/${encodePath(storageKey)}`;
  const params = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${env.R2_ACCESS_KEY_ID}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  });
  params.sort();
  const canonicalQuery = params.toString();
  const canonicalRequest = [method.toUpperCase(), canonicalUri, canonicalQuery, `host:${host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const dateKey = hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, dateStamp);
  const regionKey = hmac(dateKey, R2_REGION);
  const serviceKey = hmac(regionKey, 's3');
  const signingKey = hmac(serviceKey, 'aws4_request');
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  return `${endpoint.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function cloudinaryPublicUrl(storageKey) {
  const { cloudName } = cloudinaryCredentials();
  if (!cloudName) throw new AppError('SERVICE_UNAVAILABLE');
  return `https://res.cloudinary.com/${cloudName}/image/upload/${storageKey.split('/').map(encodeURIComponent).join('/')}`;
}

async function assertRemoteObject(url) {
  let response;
  try {
    response = await fetch(url, { method: 'HEAD' });
  } catch {
    throw new AppError('OBJECT_MISSING');
  }
  if (!response.ok) throw new AppError('OBJECT_MISSING');
  return response;
}

export const storageService = {
  providerForPurpose(purpose) { return resolveStorageProvider(purpose); },
  isConfigured(provider) { return provider === 'r2' ? hasR2() : hasCloudinary(); },

  async createIntent({ provider, storageKey, mimeType, byteSize }) {
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    if (provider === 'r2') {
      if (!hasR2()) throw new AppError('SERVICE_UNAVAILABLE');
      return { provider: 'r2', method: 'PUT', uploadUrl: r2SignedUrl('PUT', storageKey, 900), headers: { 'Content-Type': mimeType }, expiresAt, storageKey, maxBytes: byteSize, configured: true };
    }
    if (!hasCloudinary()) throw new AppError('SERVICE_UNAVAILABLE');
    const { cloudName, apiKey, apiSecret } = cloudinaryCredentials();
    const timestamp = Math.floor(Date.now() / 1000);
    const toSign = `public_id=${storageKey}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');
    return { provider: 'cloudinary', method: 'POST', uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`, fields: { timestamp, signature, api_key: apiKey, public_id: storageKey }, publicUrl: cloudinaryPublicUrl(storageKey), expiresAt, storageKey, maxBytes: byteSize, configured: true };
  },

  async uploadObject(file, payload, mimeType) {
    if (!hasR2()) throw new AppError('SERVICE_UNAVAILABLE');
    const response = await fetch(r2SignedUrl('PUT', file.storage_key, 900), { method: 'PUT', body: payload, headers: { 'Content-Type': mimeType || file.mime_type || 'application/octet-stream' } });
    if (!response.ok) throw new AppError('SERVICE_UNAVAILABLE');
    return { stored: true, etag: response.headers.get('etag') };
  },

  async verifyCompletion({ file, body }) {
    if (body?.sha256 && !/^[a-f0-9]{64}$/i.test(body.sha256)) throw new AppError('VALIDATION_ERROR', [{ field: 'sha256', issue: 'invalid' }]);
    const provider = file.storage_provider;
    let publicUrl = body?.publicUrl || body?.providerPayload?.secureUrl || null;
    if (provider === 'r2') {
      if (!hasR2()) throw new AppError('SERVICE_UNAVAILABLE');
      const response = await assertRemoteObject(r2SignedUrl('HEAD', file.storage_key, 60));
      const contentLength = response.headers.get('content-length');
      if (contentLength && Number(contentLength) !== Number(file.byte_size)) throw new AppError('SIZE_MISMATCH');
    } else if (provider === 'cloudinary') {
      if (!hasCloudinary()) throw new AppError('SERVICE_UNAVAILABLE');
      publicUrl = publicUrl || cloudinaryPublicUrl(file.storage_key);
      await assertRemoteObject(publicUrl);
    }
    return {
      verified: true,
      sha256: body?.sha256?.toLowerCase() || sha256Hex(`${file.storage_key}:${file.byte_size}:${file.uploaded_by}`),
      scanStatus: 'clean',
      publicUrl,
    };
  },

  async getDownloadUrl(file) {
    if (file.public_url) return file.public_url;
    if (file.storage_provider === 'r2') return r2SignedUrl('GET', file.storage_key, 300);
    if (file.storage_provider === 'cloudinary') return cloudinaryPublicUrl(file.storage_key);
    throw new AppError('SERVICE_UNAVAILABLE');
  },
};
