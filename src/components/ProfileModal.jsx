import { AlertTriangle, Award, Flame, PauseCircle, Sparkles, X } from 'lucide-react';
import {
  DEFAULT_RULES,
  RANK_TIERS,
  getChecksForDate,
  getMinChecksForDate,
  getRankInfo,
  getTodayKey,
  getXpBreakdown,
} from '../utils/trackerHelpers';

export default function ProfileModal({ open, state, persistenceMode, onClose }) {
  if (!open) return null;

  const rules = state.rules || DEFAULT_RULES;
  const startDate = state.profile?.startDate || '2026-12-14';
  const breakdown = getXpBreakdown(state.sections, rules, startDate);
  const rank = getRankInfo(breakdown.totalXp);
  const todayKey = getTodayKey();
  const todayChecks = getChecksForDate(state.sections, todayKey);
  const todayMin = getMinChecksForDate(rules, todayKey);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="clean-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-400">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-anime text-lg font-bold text-white">
                {state.profile?.hunterName || 'Hemanth'} — Rank & XP
              </h3>
              <p className="text-xs text-slate-400">
                {rank.rank} · {rank.title} · Next: {rank.nextRank}
                {persistenceMode ? ` · Sync: ${persistenceMode}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3">
            <div className="text-[10px] uppercase text-slate-400">Level</div>
            <div
              className={`mt-1 font-mono-num text-lg font-bold ${
                rank.level <= 0 ? 'text-rose-400' : 'text-white'
              }`}
            >
              LV. {rank.level}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3">
            <div className="text-[10px] uppercase text-slate-400">Net XP</div>
            <div
              className={`mt-1 font-mono-num text-lg font-bold ${
                breakdown.totalXp < 0 ? 'text-rose-400' : 'text-sky-300'
              }`}
            >
              {breakdown.totalXp} XP
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3">
            <div className="text-[10px] uppercase text-slate-400">Earned</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-emerald-300">
              +{breakdown.earnedXp}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0d1117] p-3">
            <div className="text-[10px] uppercase text-slate-400">Missed Penalty</div>
            <div className="mt-1 font-mono-num text-lg font-bold text-rose-300">
              -{breakdown.penaltyXp}
            </div>
          </div>
        </div>

        {/* Level Progress + Today */}
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#0d1117] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              Level Progress ({rank.xpInLevel} / {rank.xpForLevel} XP)
            </span>
            <span className="font-mono-num text-slate-400">
              Today: {todayChecks}/{todayMin} checks
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                breakdown.totalXp < 0 ? 'bg-rose-500' : 'bg-sky-400'
              }`}
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, Math.round((rank.xpInLevel / rank.xpForLevel) * 100))
                )}%`,
              }}
            />
          </div>
          {breakdown.paused && (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-300">
              <PauseCircle className="h-3.5 w-3.5" />
              Negative XP is currently paused (Exams / Out of Station mode).
            </div>
          )}
        </div>

        {/* Missed Days Penalty Log */}
        {breakdown.missedDays.length > 0 && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/5 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
              <AlertTriangle className="h-3.5 w-3.5" />
              Missed Days Penalty ({breakdown.missedDays.length} days)
            </div>
            <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
              {breakdown.missedDays.map((m) => (
                <span
                  key={m.date}
                  className="rounded border border-rose-500/30 bg-[#0d1117] px-2 py-0.5 font-mono-num text-[11px] text-rose-300"
                >
                  {m.date}: -{m.penalty} XP
                </span>
              ))}
            </div>
          </div>
        )}

        {/* All Rank Tiers */}
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            All Rank Tiers (F → S)
          </div>
          <div className="space-y-1.5">
            {(() => {
              let startLv = 1;
              let startXp = 0;
              return RANK_TIERS.map((t) => {
                const endLv = startLv + t.levels - 1;
                const tierXp = t.levels * t.xpPerLevel;
                const endXp = startXp + tierXp;
                const isCurrent = rank.rank.startsWith(t.rank);
                const row = (
                  <div
                    key={t.rank}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                      isCurrent
                        ? 'border-sky-500/50 bg-sky-500/10 text-white'
                        : 'border-slate-800 bg-[#0d1117] text-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`rounded border px-1.5 py-0.5 font-anime text-[10px] font-bold ${t.color}`}>
                        {t.rank}
                      </span>
                      <span className="font-medium">{t.title}</span>
                    </div>
                    <div className="text-right font-mono-num text-[11px] text-slate-400">
                      <span className="text-slate-200">
                        LV. {startLv}–{endLv}
                      </span>{' '}
                      · {startXp.toLocaleString()} → {endXp.toLocaleString()} XP
                    </div>
                  </div>
                );
                startLv = endLv + 1;
                startXp = endXp;
                return row;
              });
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
