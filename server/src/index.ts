import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { sendError } from './lib/httpError.js';
import adminRouter from './routes/admin.js';
import dashboardRouter from './routes/dashboard.js';
import healthRouter from './routes/health.js';
import itemsRouter from './routes/items.js';
import matchesRouter from './routes/matches.js';
import notificationsRouter from './routes/notifications.js';
import recoveryRouter from './routes/recovery.js';

export function createApp() {
  const app = express();
  const currentDir = import.meta.url
    ? path.dirname(fileURLToPath(import.meta.url))
    : path.resolve(process.cwd(), 'server/dist');
  const clientDistDir = path.resolve(currentDir, '../../client/dist');
  const clientIndexPath = path.join(clientDistDir, 'index.html');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", 'https:', 'wss:'],
          frameAncestors: ["'self'"],
        },
      },
    })
  );
  app.use(
    cors({
      origin: env.clientUrl.split(',').map((u) => u.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/items', itemsRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/recovery', recoveryRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api', (_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'API route not found');
  });

  if (fs.existsSync(clientIndexPath)) {
    app.use(express.static(clientDistDir));
    app.get('*', (_req, res) => {
      res.sendFile(clientIndexPath);
    });
  } else {
    app.use((_req, res) => {
      sendError(res, 404, 'NOT_FOUND', 'API route not found');
    });
  }

  return app;
}

const app = createApp();

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`FindIt AI API listening on http://localhost:${env.port}`);
  });
}

export default app;
