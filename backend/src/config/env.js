import dotenv from 'dotenv';

dotenv.config();

const parseBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true';
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, ''),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-jwt-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  encryptionKey:
    process.env.ENCRYPTION_KEY ||
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleRedirectUri:
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/auth/google/callback',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  geminiImageModel: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image',
  metaAppId: process.env.META_APP_ID || '',
  metaAppSecret: process.env.META_APP_SECRET || '',
  metaRedirectUri:
    process.env.META_REDIRECT_URI || 'http://localhost:4000/api/social/auth/meta/callback',
  tiktokClientKey: process.env.TIKTOK_CLIENT_KEY || '',
  tiktokClientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
  tiktokRedirectUri:
    process.env.TIKTOK_REDIRECT_URI || 'http://localhost:4000/api/social/auth/tiktok/callback',
  enableCron: parseBool(process.env.ENABLE_CRON, true),
  mcpApiKey: process.env.MCP_API_KEY || '',
  defaultAdminEmail: (process.env.DEFAULT_ADMIN_EMAIL || '').trim().toLowerCase(),
  defaultAdminPassword: process.env.DEFAULT_ADMIN_PASSWORD || '',
  defaultAdminName: process.env.DEFAULT_ADMIN_NAME || 'Admin',
};

// Snapshot of initial .env defaults so Admin Panel overrides can reset cleanly
export const envDefaults = { ...env };

export function validateRequiredEnv() {
  const missing = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.googleClientId) missing.push('GOOGLE_CLIENT_ID');
  if (!env.googleClientSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!env.encryptionKey || env.encryptionKey.length !== 64) {
    missing.push('ENCRYPTION_KEY (must be 64 hex chars / 32 bytes)');
  }
  return missing;
}
