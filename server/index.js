import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDefaultState } from './defaultData.js';
import { inspectProfile } from './scrapers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'tracker-db.json');
const DIST_DIR = path.join(__dirname, '..', 'dist');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

async function readDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    const initial = createDefaultState();
    await fs.writeFile(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
}

async function writeDb(state) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasEnvGithubToken: Boolean(process.env.GITHUB_TOKEN),
    hasEnvGeminiKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.get('/api/state', async (_req, res) => {
  try {
    const data = await readDb();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/state', async (req, res) => {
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

app.post('/api/reset', async (_req, res) => {
  try {
    const fresh = createDefaultState();
    await writeDb(fresh);
    res.json(fresh);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/inspect-profile', async (req, res) => {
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

app.post('/api/ai-sensei', async (req, res) => {
  const { summary, userApiKey } = req.body || {};
  const apiKey = userApiKey || process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.json({
      ok: true,
      mode: 'local',
      advice:
        'Local Sensei Mode: Focus on your daily non-negotiables first (LeetCode DSA Vault, GeeksforGeeks 60-Day Challenge, GitHub Projects). Then pick one 2x/week quest like System Design or CodeChef SQL to keep momentum high!',
    });
  }

  try {
    const prompt = `You are "Kuro-Sensei", an encouraging anime RPG mentor for a software/AI engineer's personal daily & weekly quest tracker.
Here is their current quest status:
${JSON.stringify(summary, null, 2)}

Give a concise, punchy, motivating 3-bullet action plan for today (max 120 words). Reference their actual quest names and any behind-target items. Use subtle anime RPG flavor (e.g., "Quest", "XP", "Rank") without being cringe.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errText.slice(0, 140)}`);
    }

    const data = await response.json();
    const advice =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Stay sharp, Hunter! Clear your daily quests first and keep your streak alive.';

    res.json({ ok: true, mode: 'gemini', advice });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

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

app.listen(PORT, () => {
  console.log(`[KuroQuest API] Running on http://localhost:${PORT}`);
});
