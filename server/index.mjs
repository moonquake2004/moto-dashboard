import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FieldValue, Firestore } from '@google-cloud/firestore';
import compression from 'compression';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 8080);
const IP_SALT =
  process.env.IP_SALT ||
  process.env.GOOGLE_CLOUD_PROJECT ||
  process.env.K_SERVICE ||
  'moto-dashboard-default-salt';
const RATE_WINDOW_MS = 60_000;
const STATS_BACKEND = process.env.STATS_BACKEND || 'auto'; // 'firestore' | 'memory' | 'auto'

const app = express();
app.set('trust proxy', true);
app.use(compression());
app.use(express.json({ limit: '16kb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Initialize Firestore when running on GCP (or explicitly requested)
let firestore = null;
const useFirestore =
  STATS_BACKEND === 'firestore' ||
  (STATS_BACKEND === 'auto' && Boolean(process.env.K_SERVICE || process.env.GOOGLE_CLOUD_PROJECT));

if (useFirestore) {
  try {
    firestore = new Firestore();
    console.log('[stats] Firestore persistence enabled');
  } catch (err) {
    console.warn('[stats] Firestore init failed, falling back to memory:', err?.message || err);
  }
} else {
  console.log('[stats] Running in local memory mode');
}

// Local in-memory fallback & fast edge rate-limit cache
const memVisits = [];
const memUnique = new Set();
const rateMap = new Map();

function hashIp(ip) {
  return crypto
    .createHmac('sha256', IP_SALT)
    .update(String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 32);
}

function isRateLimited(h, now) {
  const last = rateMap.get(h) || 0;
  if (now - last < RATE_WINDOW_MS) return true;
  rateMap.set(h, now);
  if (rateMap.size > 5000) {
    for (const [k, v] of rateMap) {
      if (now - v > RATE_WINDOW_MS * 10) rateMap.delete(k);
    }
  }
  return false;
}

async function recordVisit(ipHash, reqPath, now) {
  if (firestore) {
    const summaryRef = firestore.collection('moto_stats').doc('summary');
    const visitorRef = firestore.collection('moto_visitors').doc(ipHash);

    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(visitorRef);
      if (snap.exists) {
        const lastSeen = snap.get('lastSeen') || 0;
        if (now - lastSeen < RATE_WINDOW_MS) return;
        tx.update(visitorRef, {
          lastSeen: now,
          lastPath: reqPath,
          visits: FieldValue.increment(1),
        });
        tx.set(
          summaryRef,
          { pv: FieldValue.increment(1), updatedAt: now },
          { merge: true },
        );
      } else {
        tx.set(visitorRef, {
          firstSeen: now,
          lastSeen: now,
          lastPath: reqPath,
          visits: 1,
        });
        tx.set(
          summaryRef,
          {
            pv: FieldValue.increment(1),
            uv_all: FieldValue.increment(1),
            updatedAt: now,
          },
          { merge: true },
        );
      }
    });
    return;
  }

  memUnique.add(ipHash);
  memVisits.push({ ipHash, ts: now, path: reqPath });
  if (memVisits.length > 50000) memVisits.splice(0, memVisits.length - 50000);
}

async function readStats() {
  const cutoff = Date.now() - 24 * 3600 * 1000;
  if (firestore) {
    const summaryRef = firestore.collection('moto_stats').doc('summary');
    const [summarySnap, uv24Agg] = await Promise.all([
      summaryRef.get(),
      firestore
        .collection('moto_visitors')
        .where('lastSeen', '>=', cutoff)
        .count()
        .get(),
    ]);
    const summary = summarySnap.exists ? summarySnap.data() : {};
    return {
      pv: Number(summary?.pv || 0),
      uv24: Number(uv24Agg.data().count || 0),
      uv_all: Number(summary?.uv_all || 0),
      backend: 'firestore',
    };
  }

  const uv24Set = new Set();
  for (let i = memVisits.length - 1; i >= 0; i--) {
    if (memVisits[i].ts < cutoff) break;
    uv24Set.add(memVisits[i].ipHash);
  }
  return {
    pv: memVisits.length,
    uv24: uv24Set.size,
    uv_all: memUnique.size,
    backend: 'memory',
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'moto-dashboard-v2',
    statsBackend: firestore ? 'firestore' : 'memory',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/visit', async (req, res) => {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const h = hashIp(ip);
  const now = Date.now();
  if (isRateLimited(h, now)) {
    return res.json({ ok: true, skipped: 'rate' });
  }
  const reqPath = String(req.body?.path || '/').slice(0, 120);
  try {
    await recordVisit(h, reqPath, now);
    res.json({ ok: true });
  } catch (err) {
    console.error('[stats] visit error:', err?.message || err);
    res.status(500).json({ ok: false });
  }
});

app.get('/api/stats', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const stats = await readStats();
    res.json(stats);
  } catch (err) {
    console.error('[stats] read error:', err?.message || err);
    res.status(503).json({ pv: 0, uv24: 0, uv_all: 0 });
  }
});

// Static assets with smart cache policies
app.use(
  '/assets',
  express.static(path.join(DIST_DIR, 'assets'), {
    maxAge: '30d',
    immutable: true,
  }),
);

app.use(
  '/data',
  express.static(path.join(DIST_DIR, 'data'), {
    maxAge: '10m',
  }),
);

app.use(
  express.static(DIST_DIR, {
    maxAge: '1h',
    index: 'index.html',
  }),
);

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`moto-dashboard-v2 listening on http://0.0.0.0:${PORT}`);
});
