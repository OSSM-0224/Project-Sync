import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { env } from './server/config/env.ts';
import { connectDatabase } from './server/config/db.ts';
import { apiRouter } from './server/routes/index.ts';
import { errorHandler } from './server/middleware/errorHandler.ts';

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // Same-origin requests, curl, server-to-server
  if (origin.startsWith('chrome-extension://')) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  if (env.appUrl && origin === env.appUrl) return true;
  if (env.corsOrigins.includes(origin)) return true;
  if (/^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/.test(origin)) return true;
  return false;
}

async function startServer() {
  const mode = await connectDatabase();
  console.log(`[ProjectSync] Storage mode: ${mode}`);

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy.'));
        }
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Support base64 screenshots safely with reasonable upper bound
  app.use(express.json({ limit: '6mb' }));
  app.use('/api', apiRouter);
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });
  app.use(errorHandler);

  if (!env.isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[ProjectSync] Server listening on http://localhost:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error('[ProjectSync] Failed to start server:', err);
  process.exit(1);
});
