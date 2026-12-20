import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAdminAuthService } from './serverAuth.ts';
import { validatePortalBackup } from './src/utils/portalLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORTAL_DATA_FILE = path.resolve(__dirname, 'public', 'data', 'portal-data.json');
const PORTAL_DATA_DIR = path.dirname(PORTAL_DATA_FILE);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const app = express();

// Hide Express server fingerprint and trust single reverse-proxy hop (Cloud Run)
app.disable('x-powered-by');
app.set('trust proxy', 1);

const authService = createAdminAuthService({
  storageFilePath: path.resolve(__dirname, '.data', 'admin-auth.json'),
});

// Baseline defensive HTTP security headers (iframe-compatible for preview hosts)
const CSP_DIRECTIVES = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  IS_PRODUCTION
    ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://*.firebaseapp.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://*.firebaseapp.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
  "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
].join('; ');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  if (IS_PRODUCTION) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Content-Security-Policy', CSP_DIRECTIVES);
  }
  next();
});

// Bounded in-memory rate limiter with automatic stale entry pruning
interface RateEntry {
  count: number;
  resetAt: number;
}

function createRateLimiter(maxAttempts: number, windowMs: number, maxEntries = 2000) {
  const store = new Map<string, RateEntry>();

  const prune = (now: number) => {
    if (store.size < maxEntries) return;
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(k);
      }
    }
    if (store.size >= maxEntries) {
      const firstKey = store.keys().next().value;
      if (firstKey !== undefined) store.delete(firstKey);
    }
  };

  return {
    check(key: string): boolean {
      const now = Date.now();
      const entry = store.get(key);
      if (!entry || entry.resetAt <= now) {
        prune(now);
        store.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (entry.count >= maxAttempts) {
        return false;
      }
      entry.count += 1;
      return true;
    },
    reset(key: string): void {
      store.delete(key);
    },
  };
}

const loginIpLimiter = createRateLimiter(15, 5 * 60 * 1000);
const loginAccountLimiter = createRateLimiter(8, 15 * 60 * 1000);
const portalWriteLimiter = createRateLimiter(20, 60 * 1000);
const portalReadLimiter = createRateLimiter(120, 60 * 1000);

function getAllowedHostnames(req: Request): Set<string> {
  const allowed = new Set<string>();
  const addHost = (raw: string | undefined) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const trimmed = part.trim().toLowerCase();
      if (!trimmed) continue;
      allowed.add(trimmed);
      const withoutPort = trimmed.replace(/:\d+$/, '');
      if (withoutPort) allowed.add(withoutPort);
    }
  };
  addHost(typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined);
  addHost(req.headers.host);
  if (process.env.APP_URL) {
    try {
      const parsedAppUrl = new URL(process.env.APP_URL);
      addHost(parsedAppUrl.host);
    } catch {
      // Ignore invalid APP_URL env value
    }
  }
  return allowed;
}

// Defense-in-depth Origin check for state-changing API routes
function enforceSameOriginForMutations(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const originHeader = req.headers.origin;
  if (typeof originHeader !== 'string' || originHeader.trim() === '') {
    next();
    return;
  }
  try {
    const parsedOrigin = new URL(originHeader);
    if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
      res.status(403).json({ error: 'Asal permintaan (Origin) tidak diizinkan.' });
      return;
    }
    const allowedHosts = getAllowedHostnames(req);
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();
    if (!allowedHosts.has(originHost) && !allowedHosts.has(originHostname)) {
      res.status(403).json({ error: 'Permintaan lintas domain (cross-origin) diblokir.' });
      return;
    }
    next();
  } catch {
    res.status(403).json({ error: 'Header Origin tidak valid.' });
  }
}

app.use('/api', (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});
app.use('/api/admin', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use('/api', enforceSameOriginForMutations);
app.use('/api/admin', express.json({ limit: '64kb', strict: true }));

app.get('/api/admin/status', (_req, res) => {
  res.json(authService.getStatus());
});

app.post('/api/admin/setup', (_req, res) => {
  res.status(403).json({
    error:
      'Pembuatan akun admin dari halaman publik dinonaktifkan. Atur ADMIN_USERNAME dan ADMIN_PASSWORD melalui Settings → Secrets.',
  });
});

app.post('/api/admin/login', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!loginIpLimiter.check(clientIp)) {
    res.status(429).json({
      error: 'Terlalu banyak percobaan masuk. Silakan coba lagi beberapa menit lagi.',
    });
    return;
  }

  const body = req.body as Record<string, unknown> | undefined;
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const accountKey = `${clientIp}:${username.toLowerCase().slice(0, 64)}`;

  if (username && !loginAccountLimiter.check(accountKey)) {
    res.status(429).json({
      error: 'Akun sementara dikunci karena terlalu banyak percobaan gagal. Coba lagi nanti.',
    });
    return;
  }

  const result = authService.login(username, password);
  if (result.ok === false) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  loginIpLimiter.reset(clientIp);
  loginAccountLimiter.reset(accountKey);
  res.json({
    token: result.token,
    username: result.username,
    source: authService.getStatus().source,
  });
});

app.get('/api/admin/session', (req, res) => {
  const check = authService.verifyBearerToken(req.headers.authorization);
  if (!check.valid) {
    res.status(401).json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, username: check.username });
});

app.post('/api/admin/logout', (req, res) => {
  authService.revokeBearerToken(req.headers.authorization);
  res.json({ ok: true });
});

app.get('/api/portal-data', (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!portalReadLimiter.check(clientIp)) {
    res.status(429).json({ error: 'Terlalu banyak permintaan. Silakan tunggu sebentar.' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  if (!fs.existsSync(PORTAL_DATA_FILE)) {
    res.status(404).json({ error: 'Data publikasi belum dibuat.' });
    return;
  }
  try {
    const raw = fs.readFileSync(PORTAL_DATA_FILE, 'utf8');
    res.type('application/json').send(raw);
  } catch {
    res.status(500).json({ error: 'Gagal membaca berkas data portal.' });
  }
});

app.post('/api/portal-data', express.json({ limit: '5mb', strict: true }), (req, res) => {
  const clientIp = req.ip || 'unknown';
  if (!portalWriteLimiter.check(clientIp)) {
    res.status(429).json({ error: 'Terlalu banyak permintaan penyimpanan. Coba lagi sebentar.' });
    return;
  }

  const check = authService.verifyBearerToken(req.headers.authorization);
  if (!check.valid) {
    res.status(401).json({ error: 'Otorisasi admin diperlukan untuk menyimpan perubahan proyek.' });
    return;
  }

  const validation = validatePortalBackup(JSON.stringify(req.body ?? {}));
  if (!validation.valid || !validation.data) {
    res.status(400).json({
      error: validation.error || 'Format data portal tidak valid.',
    });
    return;
  }

  // Ensure resolved target path remains strictly confined inside public/data/
  const resolvedTarget = path.resolve(PORTAL_DATA_FILE);
  if (!resolvedTarget.startsWith(PORTAL_DATA_DIR + path.sep)) {
    res.status(400).json({ error: 'Lokasi penyimpanan data tidak valid.' });
    return;
  }

  try {
    fs.mkdirSync(PORTAL_DATA_DIR, { recursive: true });
    const tempFile = path.resolve(PORTAL_DATA_DIR, `.portal-data.${crypto.randomUUID()}.tmp`);
    fs.writeFileSync(tempFile, JSON.stringify(validation.data, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(tempFile, resolvedTarget);
    res.json({ ok: true, updatedAt: validation.data.updatedAt });
  } catch {
    res.status(500).json({ error: 'Gagal menulis pembaruan data ke berkas proyek.' });
  }
});

// Centralized API error handler so malformed JSON or oversized bodies never leak stack traces
app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status =
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status?: unknown }).status === 'number'
      ? (err as { status: number }).status
      : 400;
  if (status === 413) {
    res.status(413).json({ error: 'Ukuran data melebihi batas maksimum yang diizinkan.' });
    return;
  }
  res.status(status >= 400 && status < 600 ? status : 400).json({
    error: 'Permintaan tidak dapat diproses karena format data tidak valid.',
  });
});

async function startServer() {
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny', index: 'index.html' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PERCASI Kota Batam portal listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
