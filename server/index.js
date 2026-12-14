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

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'Hemanth';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Hemanth@Mai@Track';
const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  crypto.createHash('sha256').update(`${ADMIN_USERNAME}:${ADMIN_PASSWORD}:mai-tracker`).digest('hex');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

function signToken(username) {
  const payload = Buffer.from(
    JSON.stringify({ u: username, iat: Date.now() })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const decoded = verifyToken(token);
  if (!decoded || decoded.u !== ADMIN_USERNAME) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }
  req.user = decoded;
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
const GIST_FILENAME = 'mai-tracker-db.json';
const GIST_DESCRIPTION = 'mai-daily-tracker-db';
let cachedGistId = process.env.GIST_DB_ID || null;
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

async function findOrCreateGist(token) {
  if (cachedGistId) return cachedGistId;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'mai-daily-tracker',
  };
  const listRes = await fetch('https://api.github.com/gists?per_page=30', { headers });
  if (listRes.ok) {
    const gists = await listRes.json();
    const found = Array.isArray(gists)
      ? gists.find((g) => g.description === GIST_DESCRIPTION && g.files?.[GIST_FILENAME])
      : null;
    if (found) {
      cachedGistId = found.id;
      return cachedGistId;
    }
  }
  const initial = createDefaultState();
  initial.profile.hunterName = ADMIN_USERNAME;
  const createRes = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      public: false,
      files: { [GIST_FILENAME]: { content: JSON.stringify(initial, null, 2) } },
    }),
  });
  if (!createRes.ok) throw new Error(`Gist create failed (${createRes.status})`);
  const created = await createRes.json();
  cachedGistId = created.id;
  return cachedGistId;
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
        // First-time Redis init: migrate from existing Gist if available, else default
        const token = getEnvToken('GITHUB_TOKEN');
        if (token) {
          try {
            const gistId = await findOrCreateGist(token);
            const gRes = await fetch(`https://api.github.com/gists/${gistId}`, {
              headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${token}`,
                'User-Agent': 'mai-daily-tracker',
              },
            });
            if (gRes.ok) {
              const gist = await gRes.json();
              const content = gist.files?.[GIST_FILENAME]?.content;
              if (content) {
                const { db } = migrateDb(JSON.parse(content));
                await redisSetJson(redis, REDIS_KEY, db);
                lastPersistenceMode = 'redis';
                lastPersistenceError = '';
                return db;
              }
            }
          } catch {
            // Fall through to default state
          }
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
    }

    const token = getEnvToken('GITHUB_TOKEN');
    if (token) {
      try {
        const gistId = await findOrCreateGist(token);
        const res = await fetch(`https://api.github.com/gists/${gistId}`, {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'User-Agent': 'mai-daily-tracker',
          },
        });
        if (res.ok) {
          const gist = await res.json();
          const content = gist.files?.[GIST_FILENAME]?.content;
          if (content) {
            lastPersistenceMode = 'gist';
            lastPersistenceError = '';
            const { db, changed } = migrateDb(JSON.parse(content));
            if (changed) await writeDb(db);
            return db;
          }
        } else {
          lastPersistenceError = `Gist read failed (${res.status})`;
        }
      } catch (err) {
        lastPersistenceError = err.message;
      }
    } else {
      lastPersistenceError = 'GITHUB_TOKEN not set in Vercel environment variables';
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
    }

    const token = getEnvToken('GITHUB_TOKEN');
    if (token) {
      try {
        const gistId = await findOrCreateGist(token);
        const res = await fetch(`https://api.github.com/gists/${gistId}`, {
          method: 'PATCH',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'User-Agent': 'mai-daily-tracker',
          },
          body: JSON.stringify({
            files: { [GIST_FILENAME]: { content: JSON.stringify(state, null, 2) } },
          }),
        });
        if (res.ok) {
          lastPersistenceMode = 'gist';
          lastPersistenceError = '';
        } else {
          lastPersistenceMode = 'ephemeral-tmp';
          lastPersistenceError = `Gist write failed (${res.status})`;
        }
      } catch (err) {
        lastPersistenceMode = 'ephemeral-tmp';
        lastPersistenceError = err.message;
      }
    } else {
      lastPersistenceMode = 'ephemeral-tmp';
      lastPersistenceError = 'GITHUB_TOKEN not set in Vercel environment variables';
    }
    await fs.writeFile('/tmp/tracker-db.json', JSON.stringify(state, null, 2), 'utf-8').catch(() => {});
    return;
  }
  lastPersistenceMode = 'local-file';
  lastPersistenceError = '';
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    isServerless: IS_SERVERLESS,
    persistenceMode: lastPersistenceMode,
    persistenceError: lastPersistenceError,
    hasEnvGithubToken: Boolean(process.env.GITHUB_TOKEN),
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const token = signToken(ADMIN_USERNAME);
    return res.json({ ok: true, token, username: ADMIN_USERNAME });
  }
  return res.status(401).json({ ok: false, error: 'Invalid username or password' });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ ok: true, username: req.user.u });
});

app.get('/api/state', requireAuth, async (_req, res) => {
  try {
    const data = await readDb();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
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
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reset', requireAuth, async (_req, res) => {
  try {
    const fresh = createDefaultState();
    fresh.profile.hunterName = ADMIN_USERNAME;
    await writeDb(fresh);
    res.json(fresh);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/inspect-profile', requireAuth, async (req, res) => {
  const { platform, profileUrl, githubToken } = req.body || {};
  if (!profileUrl) {
    return res.status(400).json({ error: 'Profile URL is required' });
  }
  try {
    const token = githubToken || process.env.GITHUB_TOKEN || '';
    const stats = await inspectProfile(platform, profileUrl, { githubToken: token });
    res.json({ ok: true, stats });
  } catch (err) {
    res.status(422).json({ ok: false, error: err.message || 'Failed to inspect profile' });
  }
});

function getLocalMaiReply({ todayChecks, lowDays, rankInfo, message }) {
  if (todayChecks >= 10) {
    return `${todayChecks} checks today! You are operating at peak discipline, Hemanth. Keep this up and ${rankInfo.rank || 'F-Rank'} won't hold you for long.`;
  }
  if (todayChecks >= 8) {
    return `Solid ${todayChecks} checks today! At 8–10 checks a day, you're right on pace to climb a full rank this month. What are you tackling next?`;
  }
  if (todayChecks >= 7) {
    return `Nice job clearing ${todayChecks} checks today — XP is flowing and you're above the danger line. Push for 8+ if you have energy left.`;
  }
  if (lowDays >= 5) {
    return `${lowDays} straight days of bare-minimum or slacking (${todayChecks} checks today). Seriously, Hemanth? You won't even leave ${rankInfo.rank || 'F-Rank'} at this rate. Stop stalling and knock out 2–3 quick checks right now.`;
  }
  return message
    ? `I hear you, but you're still at ${todayChecks}/6 checks today. XP doesn't even unlock until 6 checks, and 7+ is the real standard. Pick one fast quest (DSA Vault, Exercise, or Core Subjects) and get moving.`
    : `You're at ${todayChecks} checks today. Remember: minimum 6 checks to unlock XP, and 7+ to stay off my radar. What's your plan for the next 30 minutes?`;
}

function extractMemoryNote(message = '') {
  const trimmed = message.trim();
  if (trimmed.length < 12) return null;
  if (
    /\b(will start|starting|tomorrow|exam|interview|focus on|goal|prefer|busy|schedule|target|plan|promise)\b/i.test(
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
  const apiKey = userApiKey || process.env.GEMINI_API_KEY;
  const minChecks = fullContext?.todayMinChecks ?? fullContext?.rules?.minDailyChecks ?? 5;
  const strictDays = fullContext?.rules?.strictAfterLowDays || 5;
  const xpBelow = fullContext?.rules?.xpBelowMin ?? 2;
  const xpNormal = fullContext?.rules?.xpPerCheck ?? 4;
  const checkedTitles = fullContext?.checkedTodayTitles || [];
  const memoryNote = extractMemoryNote(message);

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
      advice: getLocalMaiReply({ todayChecks, lowDays, rankInfo, message }),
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
Keep replies natural, accurate, and concise (2-4 sentences unless Hemanth asks for a detailed breakdown).`;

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
      'gemini-flash-latest',
      'gemma-4-26b-a4b-it',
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
                maxOutputTokens: 250,
              },
            }),
            signal: AbortSignal.timeout(45000),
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
        advice: getLocalMaiReply({ todayChecks, lowDays, rankInfo, message }),
      });
    }

    res.json({ ok: true, mode: 'gemini', memoryNote, advice });
  } catch {
    res.json({
      ok: true,
      mode: 'local-fallback',
      memoryNote,
      advice: getLocalMaiReply({ todayChecks, lowDays, rankInfo, message }),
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
