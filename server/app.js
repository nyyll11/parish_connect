import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { ensureDatabaseReady, query } from './db.js';
import authRoutes from './routes/auth.js';
import messagesRoutes from './routes/messages.js';
import requestsRoutes from './routes/requests.js';
import servicesRoutes from './routes/services.js';
import usersRoutes from './routes/users.js';

export function createApp({ serveStatic = false } = {}) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  // Ensure MariaDB schema is ready on cold starts (for both local & Vercel serverless)
  app.use('/api', async (req, res, next) => {
    if (req.path === '/health') return next();
    try {
      await ensureDatabaseReady();
      return next();
    } catch (err) {
      return res.status(500).json({
        error: `Database unavailable: ${err.message}`,
      });
    }
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await ensureDatabaseReady();
      await query('SELECT 1');
      return res.json({ ok: true, database: 'mariadb' });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api', servicesRoutes);
  app.use('/api/requests', requestsRoutes);
  app.use('/api/messages', messagesRoutes);
  app.use('/api', usersRoutes);

  if (serveStatic) {
    const distDir = path.join(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(500).json({ error: err?.message || 'Internal server error.' });
  });

  return app;
}
