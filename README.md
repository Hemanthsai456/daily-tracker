# KuroQuest — Anime-Style Personal Daily & Weekly Tracker

A dynamic, single-user, anime-RPG-themed daily and weekly quest tracker built for software and AI/ML engineers. Track your DSA, coding platforms, system design, core CS subjects, and AI/ML roadmap in one local-first workspace with live profile inspection.

## Features

- **Anime RPG Quest System**: Earn XP, level up from `E-Rank` to `S-Rank`, maintain streaks, and celebrate cleared targets.
- **Preloaded Personal Tracks**:
  - **LeetCode**: DSA Vault (Daily), DSA Studio (When time / Revision), DSA Quest & System Design Quest, SQL Quest & Maths Quest
  - **GitHub**: Projects & Open-Source
  - **CodeChef**: SQL & DSA
  - **GeeksforGeeks**: 60 Days DSA Challenge
  - **HackerRank**: SQL, Python (Certificates if possible), C++
  - **System Design**, **Aptitude / LR / English / Statistics / Math**, **Core Subjects** (OS, CN, SE, DBMS, OOP, DAA, DM), **Kaggle**, **Hugging Face**, and **Academic & AI/ML** (ML, DL, NLP, Transformers, LLMs, Fine Tuning, RAG, AI Agents, Deployment AWS/Azure)
- **Fully Dynamic Customization**:
  - Add or remove **sections** directly in the left navbar (just like GitHub, CodeChef, LeetCode, HackerRank).
  - Add, edit, or remove **things (quests)** and **sub-things (sub-quests)** at any time.
  - Set or change **schedules & targets** per quest: **Daily**, **2 Days / Week**, **Weekly**, **Custom Days / Week**, or **When Time / Revision**.
- **Live Profile Inspector & Sync**:
  - Paste your profile URL for **LeetCode**, **GitHub**, **CodeChef**, **GeeksforGeeks**, **HackerRank**, or custom sites.
  - Backend proxy fetches live stats (solved counts, ratings, badges, commits today, streaks) and auto-logs today's activity when detected.
- **Smart Reminders & AI Sensei**:
  - Built-in local quest advisor + desktop browser notification reminders.
  - Optional **Gemini AI Sensei** integration when you provide a `GEMINI_API_KEY`.
- **Local-First Privacy**:
  - Single-user personal tracker stored locally in `server/data/tracker-db.json` (gitignored) with JSON export/import backup.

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
   - `GITHUB_TOKEN`: Optional GitHub Personal Access Token (increases GitHub API limit from 60/hr to 5000/hr).
   - `GEMINI_API_KEY`: Optional Google Gemini API key (powers AI Sensei daily study plans).
   - You can also enter these directly in the app under **Settings & API Keys**.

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
