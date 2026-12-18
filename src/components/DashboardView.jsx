import { CheckCircle2, Flame, MessageSquare, Plus, RefreshCw, Sparkles, Target } from 'lucide-react';
import {
  COLOR_THEMES,
  DEFAULT_RULES,
  buildSmartSuggestions,
  calculateStreak,
  getCurrentWeekKeys,
  getItemProgress,
  getMaiSenseiStatus,
  getMinChecksForDate,
  getTodayKey,
} from '../utils/trackerHelpers';
import { SectionIcon } from './IconPicker';

export default function DashboardView({
  state,
  onSelectSection,
  onIncrementItem,
  onOpenReminders,
  onSyncAll,
  syncingAll,
}) {
  const allItems = state.sections.flatMap((sec) =>
    (sec.items || []).filter((it) => !it.archived).map((it) => ({ ...it, section: sec }))
  );

  const dailyItems = allItems.filter((it) => it.frequency === 'daily');
  const dailyDone = dailyItems.filter((it) => getItemProgress(it).isComplete).length;

  const weeklyItems = allItems.filter(
    (it) => it.frequency === 'weekly' || it.frequency === 'two_per_week' || it.frequency === 'custom_days'
  );
  const weeklyDone = weeklyItems.filter((it) => getItemProgress(it).isComplete).length;

  const bestStreak = allItems.reduce(
    (max, it) => Math.max(max, calculateStreak(it.completedDates)),
    0
  );

  const suggestions = buildSmartSuggestions(state.sections);
  const rules = state.rules || DEFAULT_RULES;
  const mai = getMaiSenseiStatus(state.sections, rules, state.profile?.startDate);
  const todayMinChecks = getMinChecksForDate(rules, getTodayKey());
  const linkedCount = (state.sections || []).filter((s) => Boolean(s.profileUrl)).length;

  const bannerStyle =
    mai.mood === 'strict'
      ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
      : mai.mood === 'warning'
      ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200';

  return (
    <div className="space-y-5">
      {/* Mai Sensei Accountability Strip */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${bannerStyle}`}>
        <div>
          <span className="font-anime font-bold uppercase tracking-wider">
            Mai Sensei · {mai.headline}
          </span>
          <p className="mt-0.5 text-[11px] opacity-90">{mai.message}</p>
        </div>
        {mai.todayChecks <= todayMinChecks && (
          <button
            onClick={onOpenReminders}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-current/30 bg-black/20 px-3 py-1.5 text-[11px] font-semibold hover:bg-black/30"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Reply to Mai Sensei
          </button>
        )}
      </div>

      {/* Compact Header & Inline Stats */}
      <div className="clean-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
        <div>
          <h2 className="font-anime text-xl font-bold text-white">
            Today’s Quest Board
          </h2>
          <p className="text-xs text-slate-400">
            Click +1 to log progress or open any section on the left.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <button
            type="button"
            onClick={onSyncAll}
            disabled={syncingAll || linkedCount === 0}
            title={
              linkedCount > 0
                ? `Sync all ${linkedCount} linked profile(s)`
                : 'Add a profile URL in any section to enable Sync All'
            }
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:border-sky-500/50 hover:text-white disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Syncing...' : `Sync All (${linkedCount})`}</span>
          </button>
          <div className="flex items-center gap-1.5 text-slate-300">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="font-mono-num font-semibold text-white">
              {dailyDone}/{dailyItems.length}
            </span>
            <span className="text-slate-400">Daily</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <Target className="h-4 w-4 text-sky-400" />
            <span className="font-mono-num font-semibold text-white">
              {weeklyDone}/{weeklyItems.length}
            </span>
            <span className="text-slate-400">Weekly</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="font-mono-num font-semibold text-white">{bestStreak}d</span>
            <span className="text-slate-400">Streak</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <Sparkles className="h-4 w-4 text-rose-400" />
            <span className="font-mono-num font-semibold text-white">
              {state.profile?.xp || 0}
            </span>
            <span className="text-slate-400">XP</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Clean Layout (No excessive cards) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Left: Due Today / Suggested Queue */}
        <div className="clean-panel rounded-2xl p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-anime text-sm font-bold uppercase tracking-wider text-slate-200">
              Up Next Today
            </h3>
            <span className="font-mono-num text-[11px] text-slate-400">
              {suggestions.length} pending
            </span>
          </div>

          {suggestions.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              All daily and weekly targets are cleared! Great consistency today.
            </div>
          ) : (
            <div className="max-h-[420px] divide-y divide-slate-800/80 overflow-y-auto pr-1">
              {suggestions.map((sug) => (
                <div
                  key={sug.itemId}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          sug.priority === 'high' ? 'bg-rose-400' : 'bg-amber-400'
                        }`}
                      />
                      <span className="truncate text-sm font-medium text-white">
                        {sug.title}
                      </span>
                      <button
                        onClick={() => onSelectSection(sug.sectionId)}
                        className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:text-sky-300"
                      >
                        {sug.sectionName}
                      </button>
                    </div>
                    <p className="mt-0.5 pl-4 text-[11px] text-slate-400">{sug.reason}</p>
                  </div>

                  <button
                    onClick={() => onIncrementItem(sug.sectionId, sug.itemId)}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Log
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Weekly Goal Track Progress */}
        <div className="clean-panel rounded-2xl p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-anime text-sm font-bold uppercase tracking-wider text-slate-200">
              Weekly Track Progress
            </h3>
            <span className="text-[10px] text-slate-400">This week</span>
          </div>
          <div className="space-y-2">
            {(() => {
              const weekKeys = getCurrentWeekKeys();
              return state.sections.map((sec) => {
                const theme = COLOR_THEMES[sec.color] || COLOR_THEMES.sky;
                let weekCurrent = 0;
                let weekTarget = 0;
                for (const it of sec.items || []) {
                  if (it.archived || it.frequency === 'flexible') continue;
                  const target = Math.max(1, Number(it.target) || 1);
                  const itemWeekTarget = it.frequency === 'daily' ? target * 7 : target;
                  const itemWeekDone =
                    it.frequency === 'daily'
                      ? weekKeys.reduce(
                          (sum, k) => sum + Math.min(Number(it.completedDates?.[k]) || 0, target),
                          0
                        )
                      : weekKeys.filter((k) => (it.completedDates?.[k] || 0) > 0).length;
                  weekTarget += itemWeekTarget;
                  weekCurrent += Math.min(itemWeekDone, itemWeekTarget);
                }
                const pct = weekTarget > 0 ? Math.min(100, Math.round((weekCurrent / weekTarget) * 100)) : 0;

                return (
                  <button
                    key={sec.id}
                    onClick={() => onSelectSection(sec.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-slate-800/60"
                  >
                    <span className={`rounded-md border p-1 ${theme.badge}`}>
                      <SectionIcon name={sec.icon} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-slate-200">
                          {sec.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-400">
                          {weekCurrent}/{weekTarget} ({pct}%)
                        </span>
                      </div>
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-sky-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              });
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
