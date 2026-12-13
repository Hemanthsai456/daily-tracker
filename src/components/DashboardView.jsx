import {
  CheckCircle2,
  Flame,
  Plus,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  COLOR_THEMES,
  buildSmartSuggestions,
  calculateStreak,
  getItemProgress,
} from '../utils/trackerHelpers';
import { SectionIcon } from './IconPicker';

export default function DashboardView({
  state,
  onSelectSection,
  onIncrementItem,
  onOpenReminders,
}) {
  const allItems = state.sections.flatMap((sec) =>
    (sec.items || []).map((it) => ({ ...it, section: sec }))
  );

  const dailyItems = allItems.filter((it) => it.frequency === 'daily');
  const dailyDone = dailyItems.filter((it) => getItemProgress(it).isComplete).length;

  const weeklyItems = allItems.filter((it) => it.frequency !== 'daily');
  const weeklyDone = weeklyItems.filter((it) => getItemProgress(it).isComplete).length;

  const bestStreak = allItems.reduce(
    (max, it) => Math.max(max, calculateStreak(it.completedDates)),
    0
  );

  const suggestions = buildSmartSuggestions(state.sections);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="anime-panel anime-glow relative overflow-hidden rounded-2xl p-6">
        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-500/40 bg-fuchsia-500/10 px-3 py-1 text-[11px] font-semibold text-fuchsia-300">
              <Zap className="h-3.5 w-3.5" />
              SYSTEM ONLINE // PERSONAL QUEST BOARD
            </div>
            <h2 className="mt-3 font-anime text-2xl font-bold text-white sm:text-3xl">
              Welcome back, {state.profile?.hunterName || 'Shadow Coder'}
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Lock in your daily non-negotiables, track 2x/week & weekly targets, and sync your live coding profiles.
            </p>
          </div>

          <button
            onClick={onOpenReminders}
            className="flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg transition hover:from-fuchsia-500 hover:to-cyan-500"
          >
            <Sparkles className="h-4 w-4" />
            Ask AI Sensei
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="anime-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Daily Quests</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-white">
            {dailyDone} / {dailyItems.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Cleared today</div>
        </div>

        <div className="anime-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weekly / 2x Quests</span>
            <Target className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-white">
            {weeklyDone} / {weeklyItems.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Targets hit this week</div>
        </div>

        <div className="anime-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Best Streak</span>
            <Flame className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-white">
            {bestStreak}d
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Consecutive days</div>
        </div>

        <div className="anime-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total XP</span>
            <Sparkles className="h-4 w-4 text-fuchsia-400" />
          </div>
          <div className="mt-2 font-mono-num text-2xl font-bold text-white">
            {state.profile?.xp || 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Earned from quests</div>
        </div>
      </div>

      {/* Smart Suggestible Reminders + Today's Quick Check-In */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Suggested Next Actions */}
        <div className="anime-panel rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-anime text-base font-bold text-white">
              Smart Quest Suggestions
            </h3>
            <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
              AUTO-ADVISOR
            </span>
          </div>

          {suggestions.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              All daily and weekly targets are currently on track! Take on a bonus revision in DSA Studio or Kaggle.
            </div>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map((sug) => (
                <div
                  key={sug.itemId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          sug.priority === 'high' ? 'bg-fuchsia-400' : 'bg-amber-400'
                        }`}
                      />
                      <span className="truncate text-xs font-bold text-white">
                        {sug.title}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                        {sug.sectionName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{sug.reason}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      onClick={() => onIncrementItem(sug.sectionId, sug.itemId)}
                      className="flex items-center gap-1 rounded-lg bg-fuchsia-600/90 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-fuchsia-500"
                    >
                      <Plus className="h-3 w-3" />
                      Log
                    </button>
                    <button
                      onClick={() => onSelectSection(sug.sectionId)}
                      className="rounded-lg border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300 hover:bg-slate-800"
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sections Overview */}
        <div className="anime-panel rounded-2xl p-5">
          <h3 className="mb-3 font-anime text-base font-bold text-white">
            All Tracks Overview
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {state.sections.map((sec) => {
              const theme = COLOR_THEMES[sec.color] || COLOR_THEMES.fuchsia;
              const total = sec.items?.length || 0;
              const done = (sec.items || []).filter((it) => getItemProgress(it).isComplete).length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;

              return (
                <button
                  key={sec.id}
                  onClick={() => onSelectSection(sec.id)}
                  className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-left transition hover:border-slate-600 hover:bg-slate-800/70"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-lg border p-1.5 ${theme.badge}`}>
                        <SectionIcon name={sec.icon} className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-bold text-white">{sec.name}</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {done}/{total}
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${theme.bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
