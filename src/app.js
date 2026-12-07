import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { config } from './config.js';
import { bootstrap } from './seed.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import attendanceRoutes from './routes/attendance.js';
import reportsRoutes from './routes/reports.js';
import staffRoutes from './routes/staff.js';
import notificationRoutes from './routes/notifications.js';
import adminRoutes from './routes/admin.js';
import eventRoutes from './routes/events.js';
import { schoolNow } from './lib/time.js';

function apiLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 2500,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { error: 'Terlalu banyak permintaan. Coba lagi beberapa saat lagi.' }
  });
}

function authLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { error: 'Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.' }
  });
}

function importLimiter() {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { error: 'Batas impor tercapai. Coba lagi satu jam lagi.' }
  });
}

export async function createApp() {
  await bootstrap();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ? 1 : false);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        manifestSrc: ["'self'"],
        workerSrc: ["'self'"],
        mediaSrc: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    hsts: config.isProduction ? { maxAge: 15_552_000, includeSubDomains: true } : false,
    referrerPolicy: { policy: 'same-origin' }
  }));

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  app.use(compression());

  if (config.logRequests) {
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => {
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
      });
      next();
    });
  }

  // Pengaman CSRF ringan: permintaan tulis harus JSON dan berasal dari origin yang sama.
  app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin) {
      try {
        const originUrl = new URL(origin);
        if (originUrl.host !== req.get('host')) {
          return res.status(403).json({ error: 'Permintaan dari origin yang tidak dikenal ditolak.' });
        }
      } catch {
        return res.status(403).json({ error: 'Origin permintaan tidak valid.' });
      }
    }
    if (req.path === '/api/auth/logout') return next();
    const contentType = req.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      return res.status(415).json({ error: 'Permintaan harus menggunakan Content-Type application/json.' });
    }
    return next();
  });

  app.use(express.json({ limit: '768kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/healthz', (_req, res) => {
    res.json({
      ok: true,
      name: 'Absensi Digital SMA Trinitas',
      version: config.version,
      timezone: config.timezone,
      server: schoolNow()
    });
  });

  app.use('/api', apiLimiter());
  app.use('/api/auth/login', authLimiter());
  app.use('/api/auth/register', authLimiter());
  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin/users/import', importLimiter());
  app.use('/api/admin', adminRoutes);
  app.use('/api/events', eventRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  const staticOptions = {
    maxAge: config.isProduction ? '1h' : 0,
    etag: true,
    setHeaders(res, filePath) {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  };
  app.use(express.static(config.publicDir, staticOptions));

  app.get('*', (req, res, next) => {
    if (!req.accepts('html')) return next();
    return res.sendFile(path.join(config.publicDir, 'index.html'));
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Halaman tidak ditemukan.' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    if (res.headersSent) return;

    if (error?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Format JSON tidak valid.' });
    }

    const sqliteMessage = String(error?.message || '');
    if (sqliteMessage.includes('UNIQUE constraint failed: users.email')) {
      return res.status(409).json({ error: 'Email sudah terdaftar.' });
    }
    if (sqliteMessage.includes('UNIQUE constraint failed: users.nis')) {
      return res.status(409).json({ error: 'NIS sudah terdaftar.' });
    }
    if (sqliteMessage.includes('UNIQUE constraint failed: attendance.user_id')) {
      return res.status(409).json({ error: 'Absensi untuk hari ini sudah tercatat.' });
    }

    const status = Number(error?.status) || 500;
    if (status >= 500) {
      console.error('[ERROR]', req.method, req.originalUrl, error);
    }
    const payload = { error: status >= 500 ? 'Terjadi kesalahan pada server.' : error.message };
    if (error?.details) payload.details = error.details;
    if (status >= 500 && !config.isProduction) payload.debug = error?.message;
    return res.status(status).json(payload);
  });

  return app;
}
