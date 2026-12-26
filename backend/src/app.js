import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, validateRequiredEnv } from './config/env.js';
import { logger } from './utils/logger.js';
import { requireMcpAuth } from './middlewares/auth.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import channelRoutes from './routes/channelRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import diagnosticRoutes from './routes/diagnosticRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import automationRoutes from './routes/automationRoutes.js';
import shortsRoutes from './routes/shortsRoutes.js';
import socialRoutes from './routes/socialRoutes.js';
import reportsRoutes from './routes/reportsRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import scriptRoutes from './routes/scriptRoutes.js';
import editorRoutes from './routes/editorRoutes.js';
import scheduledUploadRoutes from './routes/scheduledUploadRoutes.js';
import ytSkillsRoutes from './routes/ytSkillsRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { handleMcpHttpRequest, MCP_TOOLS_CATALOG } from './mcp/server.js';
import { requireAuth } from './middlewares/auth.js';
import { startScheduler } from './jobs/scheduler.js';
import {
  syncIntegrationsToRuntimeEnv,
  bootstrapAdminUser,
} from './services/integrationConfigService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.resolve(__dirname, '../uploads');

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || origin === env.frontendUrl) return cb(null, true);
      return cb(null, true);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(uploadsDir));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'yt-growth-automation-backend',
    timestamp: new Date().toISOString(),
  });
});

// MVC REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/channels', channelRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/diagnostics', diagnosticRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/automation', automationRoutes);
app.use('/api/shorts', shortsRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/scripts', scriptRoutes);
app.use('/api/editor', editorRoutes);
app.use('/api/uploads', scheduledUploadRoutes);
app.use('/api/yt-skills', ytSkillsRoutes);
app.use('/api/admin', adminRoutes);

// Live MCP Tool Registry Catalog for /mcp settings UI
app.get('/api/mcp/catalog', requireAuth, (_req, res) => {
  res.json({
    server: 'kashtrix-growth-studio-mcp',
    serverName: 'kashtrix-growth-studio-mcp',
    version: '2.8.0',
    toolCount: MCP_TOOLS_CATALOG.length,
    tools: MCP_TOOLS_CATALOG,
  });
});

// Authenticated Streamable HTTP MCP Endpoint (X-MCP-API-Key header)
app.post('/mcp', requireMcpAuth, handleMcpHttpRequest);
app.get('/mcp', requireMcpAuth, handleMcpHttpRequest);

app.use(notFoundHandler);
app.use(errorHandler);

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  (async () => {
    await syncIntegrationsToRuntimeEnv();
    await bootstrapAdminUser();

    const missing = validateRequiredEnv();
    if (missing.length > 0) {
      logger.warn(`Missing environment variables: ${missing.join(', ')}`);
    }

    app.listen(env.port, () => {
      logger.info(`YouTube Growth & Automation API running on http://localhost:${env.port}`);
      if (env.enableCron) {
        startScheduler();
      }
    });
  })();
}

export default app;
