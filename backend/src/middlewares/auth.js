import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';

export function signUserJwt(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isVerified: true,
        avatarUrl: true,
        mcpApiKey: true,
        createdAt: true,
        updatedAt: true,
        passwordHash: true,
        youtubeAccounts: {
          select: {
            id: true,
            channelId: true,
            channelTitle: true,
            customUrl: true,
            thumbnailUrl: true,
            subscriberCount: true,
            totalViews: true,
            videoCount: true,
            lastSyncedAt: true,
          },
        },
        socialAccounts: {
          select: {
            id: true,
            platform: true,
            accountId: true,
            accountName: true,
            handle: true,
            avatarUrl: true,
            followerCount: true,
            lastSyncedAt: true,
          },
        },
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'User account not found.' });
    }

    if (!user.isVerified && user.role !== 'ADMIN') {
      return res.status(403).json({
        error: 'Account not verified. Please wait for an administrator to verify your account.',
        code: 'NOT_VERIFIED',
      });
    }

    const { passwordHash, ...safeUser } = user;
    req.user = {
      ...safeUser,
      hasPassword: Boolean(passwordHash),
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ error: 'Invalid authentication token.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin privileges required.' });
  }
  next();
}

export async function requireMcpAuth(req, res, next) {
  try {
    const apiKey = req.headers['x-mcp-api-key'] || req.query.apiKey;
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(401).json({ error: 'Missing X-MCP-API-Key header.' });
    }

    const user = await prisma.user.findUnique({
      where: { mcpApiKey: apiKey.trim() },
      include: { youtubeAccounts: true },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid MCP API key.' });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
