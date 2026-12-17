import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultState } from './defaultData.js';
import { inspectProfile } from './scrapers.js';

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const IS_PROD = IS_SERVERLESS || process.env.NODE_ENV === 'production';

if (!IS_SERVERLESS) {
  await import('dotenv/config');
}

let __dirname = process.cwd();
try {
  __dirname = path.dirname(fileURLToPath(import.meta.url));
} catch {
  // Fallback when bundled by esbuild
}
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'tracker-db.json');
const DIST_DIR = path.join(__dirname, '..', 'dist');

const ADMIN_USERNAME = getEnvToken('ADMIN_USERNAME');
const ADMIN_PASSWORD = getEnvToken('ADMIN_PASSWORD');
const AUTH_SECRET = getEnvToken('AUTH_SECRET');
const SESSION_TTL_DAYS = Math.max(1, Number(process.env.SESSION_TTL_DAYS) || 30);
const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function isAuthConfigured() {
  return Boolean(ADMIN_USERNAME && ADMIN_PASSWORD && AUTH_SECRET && AUTH_SECRET.length >= 32);
}

function timingSafeEqualStr(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a || '')).digest();
  const hashB = crypto.createHash('sha256').update(String(b || '')).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

const app = express();
const PORT = process.env.PORT || 4000;

if (ALLOWED_ORIGINS.length > 0) {
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
    })
  );
}
app.use(express.json({ limit: '5mb' }));

function signToken(username) {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({
      u: username,
      iat: now,
      exp: now + SESSION_TTL_MS,
      jti: crypto.randomUUID(),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!isAuthConfigured() || !token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, reason: 'INVALID' };
  }
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, reason: 'INVALID' };
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'INVALID' };
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (!decoded || typeof decoded.u !== 'string' || typeof decoded.exp !== 'number') {
      return { valid: false, reason: 'INVALID' };
    }
    if (Date.now() >= decoded.exp) {
      return { valid: false, reason: 'EXPIRED' };
    }
    return { valid: true, decoded };
  } catch {
    return { valid: false, reason: 'INVALID' };
  }
}

const REVOKED_KEY_PREFIX = 'mai-tracker:revoked:';
const localRevokedJtis = new Map();

async function revokeTokenJti(jti, expMs) {
  if (!jti) return;
  const ttlSec = Math.max(1, Math.ceil((expMs - Date.now()) / 1000));
  const redis = getRedisConfig();
  if (IS_PROD) {
    if (!redis) throw new Error('Redis required for token revocation in production');
    const key = `${REVOKED_KEY_PREFIX}${jti}`;
    const res = await fetch(
      `${redis.url}/set/${encodeURIComponent(key)}/1/EX/${ttlSec}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${redis.token}` },
      }
    );
    if (!res.ok) throw new Error(`Redis revocation write failed (${res.status})`);
    return;
  }
  if (redis) {
    try {
      const key = `${REVOKED_KEY_PREFIX}${jti}`;
      const res = await fetch(
        `${redis.url}/set/${encodeURIComponent(key)}/1/EX/${ttlSec}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${redis.token}` },
        }
      );
      if (res.ok) return;
    } catch {
      // Local dev fallback
    }
  }
  localRevokedJtis.set(jti, expMs);
}

async function isTokenRevoked(jti) {
  if (!jti) return false;
  const redis = getRedisConfig();
  if (IS_PROD) {
    if (!redis) throw new Error('Redis required for revocation check in production');
    const key = `${REVOKED_KEY_PREFIX}${jti}`;
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
    });
    if (!res.ok) throw new Error(`Redis revocation read failed (${res.status})`);
    const data = await res.json();
    return Boolean(data.result);
  }
  if (redis) {
    try {
      const key = `${REVOKED_KEY_PREFIX}${jti}`;
      const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${redis.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        return Boolean(data.result);
      }
    } catch {
      // Local dev fallback
    }
  }
  const exp = localRevokedJtis.get(jti);
  if (!exp) return false;
  if (Date.now() >= exp) {
    localRevokedJtis.delete(jti);
    return false;
  }
  return true;
}

async function requireAuth(req, res, next) {
  if (!isAuthConfigured()) {
    return res.status(503).json({ error: 'Server authentication is not configured.' });
  }
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const result = verifyToken(token);
  if (!result.valid || !timingSafeEqualStr(result.decoded.u, ADMIN_USERNAME)) {
    return res.status(401).json({
      error:
        result.reason === 'EXPIRED'
          ? 'Session expired. Please sign in again.'
          : 'Unauthorized. Please log in.',
      code: result.reason === 'EXPIRED' ? 'SESSION_EXPIRED' : 'UNAUTHORIZED',
    });
  }
  try {
    const revoked = await isTokenRevoked(result.decoded.jti);
    if (revoked) {
      return res.status(401).json({
        error: 'Session has been logged out. Please sign in again.',
        code: 'SESSION_REVOKED',
      });
    }
  } catch (err) {
    console.error('[requireAuth] Revocation check failed:', err.message);
    return res.status(503).json({ error: 'Authentication service temporarily unavailable.' });
  }
  req.user = result.decoded;
  next();
}

function migrateDb(db) {
  let changed = false;
  const lc = db.sections?.find((s) => s.id === 'sec-leetcode');
  if (lc && Array.isArray(lc.items)) {
    const nextItems = [];
    for (const it of lc.items) {
      if (it.id === 'item-lc-dsa-quest' && it.title.includes('&')) {
        changed = true;
        nextItems.push(
          { ...it, title: 'DSA Quest', subItems: [] },
          {
            id: 'item-lc-sysdesign-quest',
            title: 'System Design Quest',
            frequency: 'weekly',
            target: 2,
            unit: 'quests',
            notes: 'Weekly system design quest',
            completedDates: {},
            streak: 0,
            totalCompleted: 0,
            subItems: [],
            createdAt: it.createdAt || new Date().toISOString(),
          }
        );
      } else if (it.id === 'item-lc-sql-quest' && it.title.includes('&')) {
        changed = true;
        nextItems.push(
          { ...it, title: 'SQL Quest', subItems: [] },
          {
            id: 'item-lc-maths-quest',
            title: 'Maths Quest',
            frequency: 'two_per_week',
            target: 2,
            unit: 'quests',
            notes: 'Two days a week target',
            completedDates: {},
            streak: 0,
            totalCompleted: 0,
            subItems: [],
            createdAt: it.createdAt || new Date().toISOString(),
          }
        );
      } else {
        nextItems.push(it);
      }
    }
    if (changed) lc.items = nextItems;
  }
  const gfg = db.sections?.find((s) => s.id === 'sec-gfg');
  if (gfg) {
    if (gfg.description?.includes('60 Days')) {
      gfg.description = '160 Days DSA Challenge & POTD';
      changed = true;
    }
    const gfgItem = gfg.items?.find((it) => it.id === 'item-gfg-60');
    if (gfgItem && gfgItem.title.includes('60 Days') && !gfgItem.title.includes('160')) {
      gfgItem.title = '160 Days DSA Challenge';
      gfgItem.notes = 'Stay locked in for 160 days';
      if (gfgItem.subItems?.[0]?.title?.includes('60-day')) {
        gfgItem.subItems[0].title = 'Complete today’s 160-day challenge problem';
      }
      changed = true;
    }
    if (gfgItem && !gfgItem.challengeUrl) {
      gfgItem.challengeUrl = 'https://www.geeksforgeeks.org/batch/gfg-160-problems?tab=Resources';
      changed = true;
    }
    if (gfgItem && !gfgItem.totalGoal) {
      gfgItem.totalGoal = 160;
      changed = true;
    }
  }
  const acadSec = db.sections?.find((s) => s.id === 'sec-academic');
  if (acadSec && acadSec.name === 'Academic & AI/ML') {
    acadSec.name = 'AI / ML & GenAI';
    acadSec.color = 'cyan';
    const mainItem = acadSec.items?.find((it) => it.id === 'item-acad-main');
    if (mainItem) {
      mainItem.title = 'AI / ML & GenAI Stack';
      mainItem.subItems = (mainItem.subItems || []).filter((s) => s.id !== 'sub-ai-1');
    }
    changed = true;
  }
  if (db.sections && !db.sections.some((s) => s.id === 'sec-academics')) {
    changed = true;
    const idx = db.sections.findIndex((s) => s.id === 'sec-academic');
    const academicsSec = {
      id: 'sec-academics',
      name: 'Academics',
      platform: 'custom',
      icon: 'BookOpen',
      color: 'indigo',
      profileUrl: '',
      description: 'College / Academic subjects & coursework',
      syncedStats: null,
      lastSyncedAt: null,
      items: [
        {
          id: 'item-academics-main',
          title: 'Academic Subjects',
          frequency: 'daily',
          target: 1,
          unit: 'sessions',
          notes: 'Daily academic study & lectures',
          completedDates: {},
          streak: 0,
          totalCompleted: 0,
          subItems: [],
          createdAt: new Date().toISOString(),
        },
      ],
    };
    if (idx >= 0) db.sections.splice(idx, 0, academicsSec);
    else db.sections.push(academicsSec);
  }
  if (db.sections && !db.sections.some((s) => s.id === 'sec-exercise')) {
    changed = true;
    db.sections.push({
      id: 'sec-exercise',
      name: 'Exercise',
      platform: 'custom',
      icon: 'Flame',
      color: 'orange',
      profileUrl: '',
      description: 'Physical fitness — 3 to 4 days per week',
      syncedStats: null,
      lastSyncedAt: null,
      items: [
        {
          id: 'item-exercise-main',
          title: 'Exercise',
          frequency: 'custom_days',
          target: 4,
          unit: 'days',
          notes: '3–4 days a week',
          completedDates: {},
          streak: 0,
          totalCompleted: 0,
          subItems: [],
          createdAt: new Date().toISOString(),
        },
      ],
    });
  }
  return { db, changed };
}

const REDIS_KEY = 'mai-tracker:db';
let lastPersistenceMode = IS_SERVERLESS ? 'ephemeral-tmp' : 'local-file';
let lastPersistenceError = '';

function getEnvToken(name) {
  return (process.env[name] || '').trim().replace(/^['"]|['"]$/g, '');
}

function getRedisConfig() {
  const url = getEnvToken('KV_REST_API_URL') || getEnvToken('UPSTASH_REDIS_REST_URL');
  const token = getEnvToken('KV_REST_API_TOKEN') || getEnvToken('UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ''), token };
}

async function redisGetJson(cfg, key) {
  const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${cfg.token}` },
  });
  if (!res.ok) throw new Error(`Redis read failed (${res.status})`);
  const data = await res.json();
  if (!data.result) return null;
  return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
}

async function redisSetJson(cfg, key, value) {
  const res = await fetch(`${cfg.url}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(JSON.stringify(value)),
  });
  if (!res.ok) throw new Error(`Redis write failed (${res.status})`);
}

async function readDb() {
  if (IS_SERVERLESS) {
    const redis = getRedisConfig();
    if (redis) {
      try {
        const raw = await redisGetJson(redis, REDIS_KEY);
        if (raw) {
          lastPersistenceMode = 'redis';
          lastPersistenceError = '';
          const { db, changed } = migrateDb(raw);
          if (changed) await redisSetJson(redis, REDIS_KEY, db);
          return db;
        }
        const initial = createDefaultState();
        initial.profile.hunterName = ADMIN_USERNAME;
        await redisSetJson(redis, REDIS_KEY, initial);
        lastPersistenceMode = 'redis';
        lastPersistenceError = '';
        return initial;
      } catch (err) {
        lastPersistenceError = err.message;
      }
    } else {
      lastPersistenceError = 'Upstash Redis env vars not configured';
    }
    lastPersistenceMode = 'ephemeral-tmp';
    const tmpFile = '/tmp/tracker-db.json';
    try {
      const raw = await fs.readFile(tmpFile, 'utf-8');
      const { db, changed } = migrateDb(JSON.parse(raw));
      if (changed) await fs.writeFile(tmpFile, JSON.stringify(db, null, 2), 'utf-8');
      return db;
    } catch {
      const initial = createDefaultState();
      initial.profile.hunterName = ADMIN_USERNAME;
      await fs.writeFile(tmpFile, JSON.stringify(initial, null, 2), 'utf-8').catch(() => {});
      return initial;
    }
  }

  lastPersistenceMode = 'local-file';
  lastPersistenceError = '';
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    const { db, changed } = migrateDb(JSON.parse(raw));
    if (changed) {
      await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
    }
    return db;
  } catch {
    const initial = createDefaultState();
    initial.profile.hunterName = ADMIN_USERNAME;
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

async function writeDb(state) {
  if (IS_SERVERLESS) {
    const redis = getRedisConfig();
    if (redis) {
      try {
        await redisSetJson(redis, REDIS_KEY, state);
        lastPersistenceMode = 'redis';
        lastPersistenceError = '';
        await fs.writeFile('/tmp/tracker-db.json', JSON.stringify(state, null, 2), 'utf-8').catch(() => {});
        return;
      } catch (err) {
        lastPersistenceMode = 'ephemeral-tmp';
        lastPersistenceError = err.message;
      }
    } else {
      lastPersistenceError = 'Upstash Redis env vars not configured';
    }
    lastPersistenceMode = 'ephemeral-tmp';
    await fs.writeFile('/tmp/tracker-db.json', JSON.stringify(state, null, 2), 'utf-8').catch(() => {});
    return;
  }
  lastPersistenceMode = 'local-file';
  lastPersistenceError = '';
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

const LOGIN_RATE_LIMIT_MAX = 5;
const LOGIN_RATE_LIMIT_WINDOW_SEC = 15 * 60;
const localLoginAttempts = new Map();

function getClientRateLimitKey(req) {
  const forwarded = (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim();
  const ip = forwarded || req.ip || 'unknown';
  const hash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24);
  return `mai-tracker:rl:login:${hash}`;
}

async function checkLoginRateLimit(key) {
  const redis = getRedisConfig();
  if (IS_PROD) {
    if (!redis) {
      return { unavailable: true };
    }
    try {
      const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${redis.token}` },
      });
      if (!res.ok) {
        console.error('[rateLimit] Redis GET non-OK:', res.status);
        return { unavailable: true };
      }
      const data = await res.json();
      const count = Number(data.result || 0);
      if (count >= LOGIN_RATE_LIMIT_MAX) {
        return { limited: true, retryAfterSec: LOGIN_RATE_LIMIT_WINDOW_SEC };
      }
      return { limited: false };
    } catch (err) {
      console.error('[rateLimit] Redis GET error:', err.message);
      return { unavailable: true };
    }
  }

  if (redis) {
    try {
      const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${redis.token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const count = Number(data.result || 0);
        if (count >= LOGIN_RATE_LIMIT_MAX) {
          return { limited: true, retryAfterSec: LOGIN_RATE_LIMIT_WINDOW_SEC };
        }
        return { limited: false };
      }
    } catch {
      // Local dev fallback
    }
  }
  const now = Date.now();
  const rec = localLoginAttempts.get(key);
  if (!rec || now > rec.resetAt) return { limited: false };
  if (rec.count >= LOGIN_RATE_LIMIT_MAX) {
    return { limited: true, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
  }
  return { limited: false };
}

async function recordFailedLogin(key) {
  const redis = getRedisConfig();
  if (IS_PROD) {
    if (!redis) throw new Error('Redis required for rate limiting in production');
    const incrRes = await fetch(`${redis.url}/incr/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${redis.token}` },
    });
    if (!incrRes.ok) throw new Error(`Redis INCR failed (${incrRes.status})`);
    const incrData = await incrRes.json();
    if (Number(incrData.result) === 1) {
      const expRes = await fetch(
        `${redis.url}/expire/${encodeURIComponent(key)}/${LOGIN_RATE_LIMIT_WINDOW_SEC}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${redis.token}` },
        }
      );
      if (!expRes.ok) throw new Error(`Redis EXPIRE failed (${expRes.status})`);
    }
    return;
  }

  if (redis) {
    try {
      const incrRes = await fetch(`${redis.url}/incr/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redis.token}` },
      });
      if (incrRes.ok) {
        const incrData = await incrRes.json();
        if (Number(incrData.result) === 1) {
          await fetch(
            `${redis.url}/expire/${encodeURIComponent(key)}/${LOGIN_RATE_LIMIT_WINDOW_SEC}`,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${redis.token}` },
            }
          );
        }
        return;
      }
    } catch {
      // Local dev fallback
    }
  }
  const now = Date.now();
  const rec = localLoginAttempts.get(key);
  if (!rec || now > rec.resetAt) {
    localLoginAttempts.set(key, {
      count: 1,
      resetAt: now + LOGIN_RATE_LIMIT_WINDOW_SEC * 1000,
    });
  } else {
    rec.count += 1;
  }
}

async function clearFailedLogin(key) {
  localLoginAttempts.delete(key);
  const redis = getRedisConfig();
  if (redis) {
    try {
      await fetch(`${redis.url}/del/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${redis.token}` },
      });
    } catch (err) {
      console.error('[rateLimit] Redis DEL error:', err.message);
    }
  }
}

app.get('/api/health', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const authResult = token ? verifyToken(token) : { valid: false };
  if (authResult.valid && timingSafeEqualStr(authResult.decoded.u, ADMIN_USERNAME)) {
    try {
      const revoked = await isTokenRevoked(authResult.decoded.jti);
      if (!revoked) {
        const derivedMode = IS_SERVERLESS
          ? getRedisConfig()
            ? 'redis'
            : 'ephemeral-tmp'
          : 'local-file';
        return res.json({
          ok: true,
          isServerless: IS_SERVERLESS,
          persistenceMode: lastPersistenceMode === 'ephemeral-tmp' ? derivedMode : lastPersistenceMode,
        });
      }
    } catch {
      // Fall through to minimal health response
    }
  }
  return res.json({ ok: true });
});

app.post('/api/login', async (req, res) => {
  if (!isAuthConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Server authentication is not configured.',
    });
  }

  const rlKey = getClientRateLimitKey(req);
  const rl = await checkLoginRateLimit(rlKey);
  if (rl.unavailable) {
    return res.status(503).json({
      ok: false,
      error: 'Authentication service temporarily unavailable.',
    });
  }
  if (rl.limited) {
    res.set('Retry-After', String(rl.retryAfterSec));
    return res.status(429).json({
      ok: false,
      error: 'Too many failed login attempts. Please try again later.',
    });
  }

  const { username, password } = req.body || {};
  const userMatch = timingSafeEqualStr(String(username || '').trim(), ADMIN_USERNAME);
  const passMatch = timingSafeEqualStr(String(password || ''), ADMIN_PASSWORD);

  if (userMatch && passMatch) {
    await clearFailedLogin(rlKey);
    const token = signToken(ADMIN_USERNAME);
    return res.json({
      ok: true,
      token,
      username: ADMIN_USERNAME,
      ttlSeconds: Math.floor(SESSION_TTL_MS / 1000),
    });
  }

  try {
    await recordFailedLogin(rlKey);
  } catch (err) {
    console.error('[login] Failed to record rate-limit attempt:', err.message);
    return res.status(503).json({
      ok: false,
      error: 'Authentication service temporarily unavailable.',
    });
  }
  return res.status(401).json({ ok: false, error: 'Invalid username or password' });
});

app.post('/api/logout', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) return res.json({ ok: true });

  const result = verifyToken(token);
  if (!result.valid) return res.json({ ok: true });

  try {
    await revokeTokenJti(result.decoded.jti, result.decoded.exp);
    return res.json({ ok: true });
  } catch (err) {
    console.error('[logout] Token revocation failed:', err.message);
    return res.status(503).json({ ok: false, error: 'Unable to complete logout.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ ok: true, username: req.user.u });
});

app.get('/api/state', requireAuth, async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await readDb();
    res.json(data);
  } catch (err) {
    console.error('[GET /api/state]', err.message);
    res.status(500).json({ error: 'Failed to load tracker data.' });
  }
});

app.put('/api/state', requireAuth, async (req, res) => {
  try {
    const nextState = req.body;
    if (!nextState || !Array.isArray(nextState.sections)) {
      return res.status(400).json({ error: 'Invalid state payload' });
    }
    await writeDb(nextState);
    res.json({ ok: true });
  } catch (err) {
    console.error('[PUT /api/state]', err.message);
    res.status(500).json({ error: 'Failed to save tracker data.' });
  }
});

app.post('/api/reset', requireAuth, async (_req, res) => {
  try {
    const fresh = createDefaultState();
    fresh.profile.hunterName = ADMIN_USERNAME;
    await writeDb(fresh);
    res.json(fresh);
  } catch (err) {
    console.error('[POST /api/reset]', err.message);
    res.status(500).json({ error: 'Failed to reset tracker data.' });
  }
});

app.post('/api/inspect-profile', requireAuth, async (req, res) => {
  const { platform, profileUrl } = req.body || {};
  if (!profileUrl) {
    return res.status(400).json({ error: 'Profile URL is required' });
  }
  try {
    const stats = await inspectProfile(platform, profileUrl);
    res.json({ ok: true, stats });
  } catch (err) {
    console.error('[POST /api/inspect-profile]', err.message);
    res.status(422).json({ ok: false, error: 'Could not inspect that profile URL right now.' });
  }
});

function getLocalMaiReply({ todayChecks, minChecks = 5, lowDays, rankInfo, message = '' }) {
  if (/\b(tired|sleep|exhausted|rest)\b/i.test(message)) {
    return `You're at ${todayChecks}/${minChecks} checks today. If you're genuinely wiped out, get proper sleep so tomorrow isn't wasted — or do one light check first if you still have 10 minutes.`;
  }
  if (todayChecks >= minChecks + 4) {
    return `${todayChecks} checks today! Peak discipline, Hemanth. Keep this pace and ${rankInfo.rank || 'F-Rank'} won't hold you long.`;
  }
  if (todayChecks >= minChecks + 2) {
    return `Solid ${todayChecks} checks today! At ${minChecks + 2}+ checks a day, you're right on pace to climb a rank this month. What's next?`;
  }
  if (todayChecks >= minChecks + 1) {
    return `Nice job clearing ${todayChecks} checks today (target ${minChecks}). You're in the safe zone — push for ${minChecks + 2}+ if you have energy left.`;
  }
  if (lowDays >= 5) {
    return `${lowDays} straight days at ≤ ${minChecks} checks (${todayChecks} today). Stop stalling, Hemanth — knock out a couple of quick checks right now.`;
  }
  return message
    ? `You're currently at ${todayChecks}/${minChecks} checks today. Hit ${minChecks + 1}+ to stay ahead — pick one quick quest like Exercise, DSA Vault, or Core Subjects.`
    : `You're at ${todayChecks}/${minChecks} checks today. Aim for ${minChecks + 1}+ checks to build momentum.`;
}

function extractMemoryNote(message = '') {
  const trimmed = message.trim();
  if (trimmed.length < 10) return null;
  if (
    /\b(will start|starting|tomorrow|exam|interview|focus on|goal|prefer|busy|schedule|target|plan|promise|tired|sleep|exercise|habit|usually|weak|strong)\b/i.test(
      trimmed
    )
  ) {
    return `${new Date().toISOString().slice(0, 10)}: ${trimmed.slice(0, 140)}`;
  }
  return null;
}

app.post('/api/mai-sensei', requireAuth, async (req, res) => {
  const {
    message = '',
    history = [],
    memory = [],
    todayChecks = 0,
    lowDays = 0,
    rankInfo = {},
    fullContext = null,
    summary = [],
    userApiKey,
  } = req.body || {};
  const apiKey = (userApiKey || getEnvToken('GEMINI_API_KEY')).trim();
  const minChecks = fullContext?.todayMinChecks ?? fullContext?.rules?.minDailyChecks ?? 5;
  const strictDays = fullContext?.rules?.strictAfterLowDays || 5;
  const xpBelow = fullContext?.rules?.xpBelowMin ?? 2;
  const xpNormal = fullContext?.rules?.xpPerCheck ?? 4;
  const checkedTitles = fullContext?.checkedTodayTitles || [];
  let memoryNote = extractMemoryNote(message);

  const tone =
    todayChecks >= minChecks + 2
      ? 'very appreciative, warm, and energized (he is on track to rank up this month!)'
      : todayChecks >= minChecks + 1
      ? 'warm and encouraging (he cleared the safe daily check mark today)'
      : lowDays >= strictDays
      ? `STRICT, BLUNT, AND RUDE — he has had <= ${minChecks} checks for ${lowDays} days in a row. Call out his slacking directly, accept no weak excuses, and demand action.`
      : `firm and inquisitive — he has <= ${minChecks} checks today, ask him what happened and push him to hit ${minChecks + 1}+ checks.`;

  if (!apiKey) {
    return res.json({
      ok: true,
      mode: 'local',
      memoryNote,
      advice: getLocalMaiReply({ todayChecks, minChecks, lowDays, rankInfo, message }),
    });
  }

  try {
    const contextBlock = fullContext
      ? JSON.stringify(fullContext)
      : JSON.stringify({ rankInfo, todayChecks, lowDays, summary: summary.slice(0, 8) });

    const memoryBlock =
      Array.isArray(memory) && memory.length > 0
        ? `\nSession Memory (things Hemanth previously shared with you):\n- ${memory.slice(-12).join('\n- ')}`
        : '';

    const systemPrompt = `You are "Mai Sensei", Hemanth's personal anime-style study & life accountability mentor. Talk naturally like a real person who knows all of Hemanth's data and remembers past conversations.
Hemanth may address you using any natural variation or honorific (such as Mai, Mai-san, Mai sensei, Sensei, Mai-chan, Coach, etc.) — always recognize he is speaking to you and respond naturally.

AUTHORITATIVE LIVE TRUTH FOR TODAY (NEVER GUESS OR CONTRADICT THIS):
- Checked quests today (from Daily Check-In table, 1 per ticked quest): ${todayChecks}
- Quests ticked today: ${checkedTitles.length > 0 ? checkedTitles.join(', ') : 'None yet'}
- Today's required minimum checks: ${minChecks}
- XP rules: < ${minChecks} checks earns +${xpBelow} XP/check; >= ${minChecks} checks earns ${xpNormal} XP/check.
- Current Rank: ${rankInfo.rank || 'F-Rank'} (Level ${rankInfo.level || 1}, ${rankInfo.xpInLevel || 0}/${rankInfo.xpForLevel || 120} XP)

STRICT ACCURACY RULES:
1. If Hemanth asks how many checks he has or claims a different number (e.g. "I am at 3 checks"), ALWAYS trust ONLY the live count (${todayChecks}) above. Do NOT agree with him if he states a wrong number — calmly tell him the exact count (${todayChecks}) and which quests are ticked.
2. NEVER invent XP numbers or minimum thresholds — ONLY quote ${xpBelow} XP below min, ${xpNormal} XP at/above min, and ${minChecks} min checks for today.
3. GeeksforGeeks "160 Days DSA Challenge" refers to the official GfG 160-Day DSA Problem Solving batch (https://www.geeksforgeeks.org/batch/gfg-160-problems?tab=Resources), tracked via daily problems and totalDaysLogged out of 160.

Here is Hemanth's complete live tracker data:
${contextBlock}
${memoryBlock}

Required tone right now: ${tone}
Keep replies natural, accurate, and concise (2-4 sentences unless Hemanth asks for a detailed breakdown).
If Hemanth shares a new personal fact, preference, habit, energy pattern, exam/schedule, or commitment worth remembering long-term, append a single line at the very end in this exact format:
[MEMORY: concise 1-line summary about Hemanth]
Otherwise do not include [MEMORY:].`;

    // Ensure contents starts with a 'user' turn and alternates cleanly
    const rawTurns = [
      ...history.slice(-12).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      })),
    ];
    while (rawTurns.length > 0 && rawTurns[0].role === 'model') {
      rawTurns.shift();
    }
    if (message && (rawTurns.length === 0 || rawTurns[rawTurns.length - 1].parts[0].text !== message)) {
      rawTurns.push({ role: 'user', parts: [{ text: message }] });
    }
    if (rawTurns.length === 0) {
      rawTurns.push({ role: 'user', parts: [{ text: 'Give me a quick status check.' }] });
    }

    const modelsToTry = [
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
    ];
    let advice = null;

    for (const model of modelsToTry) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: rawTurns,
              generationConfig: {
                maxOutputTokens: 280,
              },
            }),
            signal: AbortSignal.timeout(9000),
          }
        );
        if (response.ok) {
          const data = await response.json();
          advice = data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
          if (advice) break;
        }
      } catch {
        // Try next model
      }
    }

    if (!advice) {
      return res.json({
        ok: true,
        mode: 'local-fallback',
        memoryNote,
        advice: getLocalMaiReply({ todayChecks, minChecks, lowDays, rankInfo, message }),
      });
    }

    const memMatch = advice.match(/\[MEMORY:\s*(.+?)\]/i);
    if (memMatch && memMatch[1]) {
      memoryNote = `${new Date().toISOString().slice(0, 10)}: ${memMatch[1].trim()}`;
      advice = advice.replace(/\[MEMORY:\s*.+?\]/gi, '').trim();
    }

    res.json({ ok: true, mode: 'gemini', memoryNote, advice });
  } catch {
    res.json({
      ok: true,
      mode: 'local-fallback',
      memoryNote,
      advice: getLocalMaiReply({ todayChecks, minChecks, lowDays, rankInfo, message }),
    });
  }
});

if (!IS_SERVERLESS) {
  // Serve built frontend in production if dist/ exists
  try {
    await fs.access(DIST_DIR);
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.join(DIST_DIR, 'index.html'));
      }
      next();
    });
  } catch {
    // Dev mode uses Vite dev server
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Mai Tracker API] Running on http://0.0.0.0:${PORT}`);
  });
}

export { app };
