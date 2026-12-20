# MAI Daily Tracker — Anime-Style Personal Daily & Weekly Quest Tracker

A dynamic, single-user, anime-RPG-themed daily and weekly quest tracker built for software and AI/ML engineers. Track your DSA, coding platforms, system design, core CS subjects, and AI/ML roadmap with Upstash Redis cloud sync (or local JSON in development) and live profile inspection.

## Features

- **Anime RPG Quest System**: Earn XP, level up from `F-Rank` to `S-Rank` with a full-screen `Level Up!` overlay and tier-specific `Rank Up` cinematics (`F → S`), maintain streaks, and track missed-day penalties.
- **Preloaded Personal Tracks**:
  - **LeetCode**: DSA Vault (Daily), DSA Studio (When time / Revision), DSA Quest, System Design Quest, SQL Quest & Maths Quest
  - **GitHub**: Projects & Open-Source
  - **CodeChef**: SQL & DSA
  - **GeeksforGeeks**: 160 Days DSA Challenge
  - **HackerRank**: SQL, Python, C++
  - **System Design**, **Aptitude & Math**, **Core Subjects** (OS, CN, SE, DBMS, OOP, DAA, DM), **Kaggle**, **Hugging Face**, **Academics**, **AI / ML & GenAI**, and **Exercise**
- **Fully Dynamic Customization**:
  - Add or remove **sections** directly in the left navbar.
  - Add, edit, archive, or restore **quests** and **sub-quests** at any time (archiving preserves historical check-ins and earned XP).
  - Set or change **schedules & targets** per quest: **Daily**, **2 Days / Week**, **Weekly**, **Custom Days / Week**, or **When Time / Revision (Flexible)**.
- **Live Profile Inspector & Sync**:
  - Paste your profile URL for **LeetCode**, **GitHub**, **CodeChef**, **GeeksforGeeks**, **HackerRank**, or custom sites.
  - Backend proxy fetches live stats (solved counts, ratings, badges, recent public pushes, streaks) on manual sync or periodic refresh and displays them in the section panel (check-ins are logged manually).
- **Smart Reminders & Mai Sensei**:
  - Built-in quest advisor + desktop browser notification reminders.
  - Persistent **Mai Sensei** chat threads and session memory powered by server-side `GEMINI_API_KEY` (or an optional temporary in-memory key).
- **Durable Storage & Sync**:
  - Single-user personal tracker backed by Upstash Redis with versioned compare-and-set writes in production (and `server/data/tracker-db.json` locally) plus JSON export/import backup.

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **(Optional) Configure API keys**:
   Copy `.env.example` to `.env` if you want to add optional keys:
   ```bash
   cp .env.example .env
   ```
   - `GITHUB_TOKEN`: Optional GitHub Personal Access Token (configured on the server to increase GitHub API rate limits).
   - `GEMINI_API_KEY`: Optional Google Gemini API key (configured on the server for Mai Sensei). You can also enter a temporary in-memory Gemini key in **Settings** for the current tab session.

3. **Run in development mode** (starts both Express API on `:4000` and Vite React app on `:5173`):
   ```bash
   npm run dev
   ```

4. **Build & run in production mode**:
   ```bash
   npm run build
   npm start
   ```

## Project Structure

```text
daily-tracker/
├── server/
│   ├── index.js          # Express API, local JSON persistence, AI Sensei & static serving
│   ├── scrapers.js       # Live profile inspectors (GitHub, LeetCode, CodeChef, GfG, HackerRank)
│   └── defaultData.js    # Default sections, quests, and sub-quests
├── src/
│   ├── components/       # Sidebar, QuestCard, ProfileSyncPanel, DashboardView, RemindersView, Modals
│   ├── utils/            # Streak, XP/rank, weekly/daily progress, smart suggestion helpers
│   ├── App.jsx           # Main application state & interactive handlers
│   └── index.css         # Tailwind CSS v4 + anime cyber-obsidian theme
├── .env.example          # Optional environment variables template
├── .gitignore            # Ignores node_modules, dist, .env, and personal tracker-db.json
└── package.json
```

## Known Limitations

- **Offline full-page reload**: There is no Service Worker caching `index.html`, though unsaved edits remain protected in `localStorage` until connectivity returns.
- **GitHub events API**: Recent event counts reflect the last 30 events visible to your token.
