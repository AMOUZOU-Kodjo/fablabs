import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  SESSION_COOKIE_SECRET: z.string().min(16),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ENDPOINT: z.preprocess((v) => v || undefined, z.string().url().optional()),
  R2_REGION: z.string().default('auto'),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_URL: z.string().optional(),
  EMAIL_PROVIDER: z.string().optional(),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  SEARCH_PROVIDER: z.enum(['meilisearch', 'postgres']).default('postgres'),
  SEARCH_URL: z.string().optional(),
  SEARCH_MASTER_KEY: z.string().optional(),
  MAX_UPLOAD_BYTES: z.coerce.number().default(26214400),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info')
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration');
  console.error(parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
export const corsOrigins = parsed.data.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);
