import { prisma } from '../config/db.js';
import { env, envDefaults } from '../config/env.js';
import { encryptToken, decryptToken, generateMcpApiKey, hashPassword } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { AppError } from '../middlewares/errorHandler.js';

export const SUPPORTED_PROVIDERS = {
  YOUTUBE: {
    provider: 'YOUTUBE',
    displayName: 'YouTube & Google OAuth 2.0',
    description: 'Connect YouTube channels for Analytics v2, Video Uploads, Comments & SEO Studio.',
    clientIdLabel: 'Google Client ID',
    secretLabel: 'Google Client Secret',
    redirectLabel: 'Google OAuth Redirect URI',
    defaultRedirectPath: '/api/auth/google/callback',
  },
  META: {
    provider: 'META',
    displayName: 'Meta (Facebook & Instagram)',
    description: 'Connect Facebook Pages & Instagram Business accounts for Insights, Messaging & Publishing.',
    clientIdLabel: 'Meta App ID',
    secretLabel: 'Meta App Secret',
    redirectLabel: 'Meta OAuth Redirect URI',
    defaultRedirectPath: '/api/social/auth/meta/callback',
  },
  TIKTOK: {
    provider: 'TIKTOK',
    displayName: 'TikTok Developer API v2',
    description: 'Connect TikTok Creator accounts for Analytics, Video Sync & Direct Publishing.',
    clientIdLabel: 'TikTok Client Key',
    secretLabel: 'TikTok Client Secret',
    redirectLabel: 'TikTok OAuth Redirect URI',
    defaultRedirectPath: '/api/social/auth/tiktok/callback',
  },
  GEMINI: {
    provider: 'GEMINI',
    displayName: 'Google Gemini AI Studio',
    description: 'Powers AI Script Lab, Diagnostics, SEO Optimizer, Thumbnails & AI Video Auto-Edit.',
    clientIdLabel: 'Primary Gemini Model',
    secretLabel: 'Gemini API Key',
    redirectLabel: 'Gemini Image Model',
    defaultRedirectPath: '',
  },
  APP: {
    provider: 'APP',
    displayName: 'Application & Domain Settings',
    description: 'Public base URL used for OAuth callbacks and CORS.',
    clientIdLabel: 'Public Frontend URL',
    secretLabel: '',
    redirectLabel: '',
    defaultRedirectPath: '',
  },
};

function maskSecret(val) {
  if (!val) return '';
  const str = String(val);
  if (str.length <= 6) return '••••••';
  return `${str.slice(0, 3)}••••••${str.slice(-4)}`;
}

function safeDecrypt(cipher) {
  if (!cipher) return '';
  try {
    return decryptToken(cipher);
  } catch (err) {
    logger.warn(`Failed to decrypt integration secret: ${err.message}`);
    return '';
  }
}

/**
 * Loads PlatformIntegration rows from MySQL and hot-applies overrides onto live `env`,
 * keeping `.env` values as seamless fallback defaults for anything not overridden in Admin Panel.
 */
export async function syncIntegrationsToRuntimeEnv() {
  // Start from clean .env defaults every time we re-sync
  env.googleClientId = envDefaults.googleClientId;
  env.googleClientSecret = envDefaults.googleClientSecret;
  env.googleRedirectUri = envDefaults.googleRedirectUri;
  env.metaAppId = envDefaults.metaAppId;
  env.metaAppSecret = envDefaults.metaAppSecret;
  env.metaRedirectUri = envDefaults.metaRedirectUri;
  env.tiktokClientKey = envDefaults.tiktokClientKey;
  env.tiktokClientSecret = envDefaults.tiktokClientSecret;
  env.tiktokRedirectUri = envDefaults.tiktokRedirectUri;
  env.geminiApiKey = envDefaults.geminiApiKey;
  env.geminiModel = envDefaults.geminiModel;
  env.geminiImageModel = envDefaults.geminiImageModel;
  env.frontendUrl = envDefaults.frontendUrl;

  try {
    const rows = await prisma.platformIntegration.findMany();
    for (const row of rows) {
      if (!row.isEnabled) continue;
      const secret = safeDecrypt(row.encryptedSecret);
      const extra = row.extraConfigJson && typeof row.extraConfigJson === 'object' ? row.extraConfigJson : {};

      switch (row.provider) {
        case 'YOUTUBE':
          if (row.clientId) env.googleClientId = row.clientId.trim();
          if (secret) env.googleClientSecret = secret.trim();
          if (row.redirectUri) env.googleRedirectUri = row.redirectUri.trim();
          break;
        case 'META':
          if (row.clientId) env.metaAppId = row.clientId.trim();
          if (secret) env.metaAppSecret = secret.trim();
          if (row.redirectUri) env.metaRedirectUri = row.redirectUri.trim();
          if (extra.scopes) process.env.META_SCOPES = String(extra.scopes).trim();
          break;
        case 'TIKTOK':
          if (row.clientId) env.tiktokClientKey = row.clientId.trim();
          if (secret) env.tiktokClientSecret = secret.trim();
          if (row.redirectUri) env.tiktokRedirectUri = row.redirectUri.trim();
          break;
        case 'GEMINI':
          if (secret) env.geminiApiKey = secret.trim();
          if (row.clientId) env.geminiModel = row.clientId.trim();
          if (row.redirectUri) env.geminiImageModel = row.redirectUri.trim();
          break;
        case 'APP':
          if (row.clientId) env.frontendUrl = row.clientId.trim().replace(/\/$/, '');
          break;
        default:
          break;
      }
    }
  } catch (err) {
    logger.warn(`Could not sync PlatformIntegration overrides (using .env defaults): ${err.message}`);
  }
}

/**
 * Ensures there is at least one ADMIN user on startup:
 * - If DEFAULT_ADMIN_EMAIL + DEFAULT_ADMIN_PASSWORD are provided in .env, upserts that admin account.
 * - Otherwise, if users already exist (e.g. legacy Google-only DB) and none has role=ADMIN, promotes the earliest user.
 */
export async function bootstrapAdminUser() {
  try {
    if (env.defaultAdminEmail && env.defaultAdminPassword) {
      const existing = await prisma.user.findUnique({ where: { email: env.defaultAdminEmail } });
      if (!existing) {
        await prisma.user.create({
          data: {
            email: env.defaultAdminEmail,
            name: env.defaultAdminName || 'Admin',
            passwordHash: hashPassword(env.defaultAdminPassword),
            role: 'ADMIN',
            isVerified: true,
            mcpApiKey: generateMcpApiKey(),
          },
        });
        logger.info(`Bootstrapped default admin account: ${env.defaultAdminEmail}`);
      } else if (existing.role !== 'ADMIN' || !existing.passwordHash || !existing.isVerified) {
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            role: 'ADMIN',
            isVerified: true,
            ...(existing.passwordHash ? {} : { passwordHash: hashPassword(env.defaultAdminPassword) }),
          },
        });
      }
      return;
    }

    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (adminCount === 0) {
      const firstUser = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
      if (firstUser) {
        await prisma.user.update({
          where: { id: firstUser.id },
          data: { role: 'ADMIN', isVerified: true },
        });
        logger.info(`Promoted initial user ${firstUser.email} to ADMIN.`);
      }
    }
  } catch (err) {
    logger.warn(`Admin bootstrap skipped: ${err.message}`);
  }
}

export async function getAdminIntegrationsView() {
  await syncIntegrationsToRuntimeEnv();
  const rows = await prisma.platformIntegration.findMany();
  const rowMap = new Map(rows.map((r) => [r.provider, r]));

  const buildEntry = (providerKey, runtimeClientId, runtimeSecret, runtimeRedirectUri, defaultClientId, defaultSecret, defaultRedirectUri) => {
    const meta = SUPPORTED_PROVIDERS[providerKey];
    const row = rowMap.get(providerKey);
    const hasDbOverride = Boolean(row && (row.clientId || row.encryptedSecret || row.redirectUri));
    const configured =
      providerKey === 'GEMINI'
        ? Boolean(runtimeSecret)
        : providerKey === 'APP'
          ? Boolean(runtimeClientId)
          : Boolean(runtimeClientId && runtimeSecret);

    return {
      ...meta,
      isEnabled: row ? row.isEnabled : true,
      configured,
      source: hasDbOverride ? 'admin_panel' : configured ? 'env_default' : 'not_configured',
      clientId: runtimeClientId || '',
      hasSecret: Boolean(runtimeSecret),
      secretMasked: maskSecret(runtimeSecret),
      redirectUri: runtimeRedirectUri || '',
      defaults: {
        clientId: defaultClientId || '',
        hasSecret: Boolean(defaultSecret),
        redirectUri: defaultRedirectUri || '',
      },
      extraConfig: row?.extraConfigJson || {},
      updatedAt: row?.updatedAt || null,
    };
  };

  return [
    buildEntry(
      'YOUTUBE',
      env.googleClientId,
      env.googleClientSecret,
      env.googleRedirectUri,
      envDefaults.googleClientId,
      envDefaults.googleClientSecret,
      envDefaults.googleRedirectUri
    ),
    buildEntry(
      'META',
      env.metaAppId,
      env.metaAppSecret,
      env.metaRedirectUri,
      envDefaults.metaAppId,
      envDefaults.metaAppSecret,
      envDefaults.metaRedirectUri
    ),
    buildEntry(
      'TIKTOK',
      env.tiktokClientKey,
      env.tiktokClientSecret,
      env.tiktokRedirectUri,
      envDefaults.tiktokClientKey,
      envDefaults.tiktokClientSecret,
      envDefaults.tiktokRedirectUri
    ),
    buildEntry(
      'GEMINI',
      env.geminiModel,
      env.geminiApiKey,
      env.geminiImageModel,
      envDefaults.geminiModel,
      envDefaults.geminiApiKey,
      envDefaults.geminiImageModel
    ),
    buildEntry(
      'APP',
      env.frontendUrl,
      '',
      '',
      envDefaults.frontendUrl,
      '',
      ''
    ),
  ];
}

export async function updateIntegrationProvider(providerRaw, payload, adminUserId) {
  const provider = String(providerRaw || '').toUpperCase();
  const spec = SUPPORTED_PROVIDERS[provider];
  if (!spec) {
    throw new AppError(`Unsupported integration provider: ${provider}`, 400);
  }

  const existing = await prisma.platformIntegration.findUnique({ where: { provider } });
  const clientId = payload.clientId !== undefined ? String(payload.clientId || '').trim() : existing?.clientId || '';
  const redirectUri = payload.redirectUri !== undefined ? String(payload.redirectUri || '').trim() : existing?.redirectUri || '';
  const isEnabled = payload.isEnabled !== undefined ? Boolean(payload.isEnabled) : existing?.isEnabled ?? true;

  let encryptedSecret = existing?.encryptedSecret || null;
  if (typeof payload.secret === 'string' && payload.secret.trim().length > 0) {
    encryptedSecret = encryptToken(payload.secret.trim());
  }

  const extraConfigJson =
    payload.extraConfig !== undefined ? payload.extraConfig : existing?.extraConfigJson || undefined;

  await prisma.platformIntegration.upsert({
    where: { provider },
    update: {
      displayName: spec.displayName,
      isEnabled,
      clientId: clientId || null,
      encryptedSecret,
      redirectUri: redirectUri || null,
      extraConfigJson,
      updatedByUserId: adminUserId,
    },
    create: {
      provider,
      displayName: spec.displayName,
      isEnabled,
      clientId: clientId || null,
      encryptedSecret,
      redirectUri: redirectUri || null,
      extraConfigJson,
      updatedByUserId: adminUserId,
    },
  });

  await syncIntegrationsToRuntimeEnv();
  return getAdminIntegrationsView();
}

export async function resetIntegrationProvider(providerRaw) {
  const provider = String(providerRaw || '').toUpperCase();
  if (!SUPPORTED_PROVIDERS[provider]) {
    throw new AppError(`Unsupported integration provider: ${provider}`, 400);
  }
  await prisma.platformIntegration.deleteMany({ where: { provider } });
  await syncIntegrationsToRuntimeEnv();
  return getAdminIntegrationsView();
}
