import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import adminRouter from './routes/admin.js';
import dashboardRouter from './routes/dashboard.js';
import healthRouter from './routes/health.js';
import itemsRouter from './routes/items.js';
import matchesRouter from './routes/matches.js';
import notificationsRouter from './routes/notifications.js';
import recoveryRouter from './routes/recovery.js';

export function createApp() {
  const app = express();

  app.use(helmet());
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

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  return app;
}

const app = createApp();

if (process.env.NODE_ENV !== 'test') {
  app.listen(env.port, () => {
    console.log(`FindIt AI API listening on http://localhost:${env.port}`);
  });
}

export default app;
