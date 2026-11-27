import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { initDatabase, refreshExpiryAndSafetyState } from './server/db';
import { createApiRouter } from './server/routes';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const dbStatus = await initDatabase();
  await refreshExpiryAndSafetyState();

  // Periodic background food expiry check every 60 seconds
  setInterval(() => {
    refreshExpiryAndSafetyState().catch((err) => {
      console.error('Expiry sweeper error:', err);
    });
  }, 60_000);

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Serve uploaded food/delivery photos securely
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  }, express.static(uploadsDir));

  // Mount API routes
  app.use('/api', createApiRouter());

  // Serve Vite middleware in dev, or built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FoodBridge server listening on port ${PORT} (${dbStatus.mode})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FoodBridge server:', err);
  process.exit(1);
});
