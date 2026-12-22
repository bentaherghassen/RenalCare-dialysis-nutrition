import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { DIST_DIR, FRONTEND_ROOT, PROJECT_ROOT } from './config/env.ts';
import {
  aiRateLimiter,
  apiRateLimiter,
  authRateLimiter,
  webhookRateLimiter,
} from './middleware/rateLimiter.ts';
import { securityHeadersMiddleware } from './middleware/securityHeaders.ts';
import { loadAuthenticatedAccount, requireAuthentication } from './middleware/authentication.ts';
import { apiErrorHandler, normalizeApiErrorResponses } from './middleware/apiErrors.ts';
import { requestLoggingMiddleware } from './shared/logger.ts';
import { registerAiRoutes } from './modules/ai/ai.routes.ts';
import { registerAuthRoutes } from './modules/auth/auth.routes.ts';
import { registerAutomationRoutes } from './modules/automations/automations.routes.ts';
import { registerWebhookRoutes } from './modules/automations/webhooks.routes.ts';
import { registerBillingRoutes } from './modules/billing/billing.routes.ts';
import { registerFcmRoutes } from './modules/notifications/fcm.routes.ts';
import { registerSeoRoutes } from './modules/seo/seo.routes.ts';
import { registerProfileRoutes } from './modules/users/profiles.routes.ts';
import { registerWorkspaceRoutes } from './modules/workspace/workspace.routes.ts';

export async function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(requestLoggingMiddleware);
  app.use(normalizeApiErrorResponses);
  app.use(securityHeadersMiddleware);

  const largeUploadParser = express.json({ limit: '11mb' });
  const standardJsonParser = express.json({
    limit: '512kb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  });

  app.use((req, res, next) => {
    if (req.path === '/api/labs/extract-bilan' || req.path === '/api/nutrition-scan') {
      largeUploadParser(req, res, next);
      return;
    }
    standardJsonParser(req, res, next);
  });

  app.use('/api', apiRateLimiter);
  app.use('/api', loadAuthenticatedAccount);
  app.use(
    [
      '/api/auth/me',
      '/api/auth/logout',
      '/api/auth/email-notifications',
      '/api/auth/account',
      '/api/auth/change-password',
      '/api/auth/profiles',
      '/api/workspace',
      '/api/chat',
      '/api/labs/extract-bilan',
      '/api/nutrition-scan',
      '/api/billing',
      '/api/fcm',
      '/api/automations',
    ],
    requireAuthentication,
  );
  app.use(
    [
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/google',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/reset-password-google',
      '/api/auth/account',
      '/api/auth/change-password',
    ],
    authRateLimiter,
  );
  app.use(['/api/labs/extract-bilan', '/api/nutrition-scan', '/api/chat'], aiRateLimiter);
  app.use('/api/webhooks', webhookRateLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, database: 'sqlite' });
  });

  registerAuthRoutes(app);
  registerProfileRoutes(app);
  registerWorkspaceRoutes(app);
  registerAiRoutes(app);
  registerBillingRoutes(app);
  registerFcmRoutes(app);
  registerAutomationRoutes(app);
  registerWebhookRoutes(app);
  registerSeoRoutes(app);
  app.use(apiErrorHandler);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(PROJECT_ROOT, 'vite.config.ts'),
      root: FRONTEND_ROOT,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  return app;
}
