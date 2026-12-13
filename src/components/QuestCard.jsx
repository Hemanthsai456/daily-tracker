import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Flame,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  COLOR_THEMES,
  FREQUENCY_OPTIONS,
  calculateStreak,
  getFrequencyMeta,
  getItemProgress,
  getLast7Days,
} from '../utils/trackerHelpers';

export default function QuestCard({
  item,
  color = 'fuchsia',
  onIncrement,
  onDecrement,
  onUpdateItem,
  onDeleteItem,
  onToggleSubItem,
  onAddSubItem,
  onDeleteSubItem,
}) {
  const [expanded, setExpanded] = useState(true);
  const [editing, setEditing] = useState(false);
  const [newSubTitle, setNewSubTitle] = useState('');

  const [editTitle, setEditTitle] = useState(item.title);
  const [editFreq, setEditFreq] = useState(item.frequency);
  const [editTarget, setEditTarget] = useState(item.target);
  const [editUnit, setEditUnit] = useState(item.unit || 'tasks');
  const [editNotes, setEditNotes] = useState(item.notes || '');

  const theme = COLOR_THEMES[color] || COLOR_THEMES.fuchsia;
  const prog = getItemProgress(item);
  const freqMeta = getFrequencyMeta(item.frequency);
  const streak = calculateStreak(item.completedDates);
  const last7 = getLast7Days();

  function handleSaveEdit(e) {
    e.preventDefault();
    if (!editTitle.trim()) return;
    onUpdateItem(item.id, {
      title: editTitle.trim(),
      frequency: editFreq,
      target: Math.max(1, Number(editTarget) || 1),
      unit: editUnit.trim() || 'tasks',
      notes: editNotes.trim(),
    });
    setEditing(false);
  }

  function handleAddSub(e) {
    e.preventDefault();
    if (!newSubTitle.trim()) return;
    onAddSubItem(item.id, newSubTitle.trim());
    setNewSubTitle('');
  }

  return (
    <div
      className={`anime-panel rounded-2xl p-4 transition-all duration-200 ${
        prog.isComplete ? 'border-emerald-500/40 shadow-lg shadow-emerald-500/5' : 'hover:border-slate-700'
      }`}
    >
      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-anime text-xs font-bold uppercase tracking-wider text-fuchsia-400">
              Edit Quest Target & Schedule
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Quest title"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-white focus:border-fuchsia-500 focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Schedule</label>
              <select
                value={editFreq}
                onChange={(e) => setEditFreq(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-2.5 py-2 text-xs text-white focus:border-fuchsia-500 focus:outline-none"
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Target ({editFreq === 'daily' ? 'per day' : 'per week'})
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={editTarget}
                onChange={(e) => setEditTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white focus:border-fuchsia-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Unit</label>
              <input
                type="text"
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value)}
                placeholder="problems / sessions"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-white focus:border-fuchsia-500 focus:outline-none"
              />
            </div>
          </div>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-200 focus:border-fuchsia-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-fuchsia-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-fuchsia-500"
            >
              Save Changes
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold ${theme.badge}`}
                >
                  {freqMeta.badge}
                </span>
                {streak > 0 && (
                  <span className="flex items-center gap-1 rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-orange-300">
                    <Flame className="h-3 w-3 text-orange-400" />
                    {streak}d streak
                  </span>
                )}
                {prog.isComplete && (
                  <span className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    CLEARED
                  </span>
                )}
              </div>

              <h3 className="mt-1.5 font-anime text-base font-bold text-white">
                {item.title}
              </h3>
              {item.notes && (
                <p className="mt-0.5 text-xs text-slate-400">{item.notes}</p>
              )}
            </div>

            {/* Action Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onDecrement(item.id)}
                title="Decrease today's count"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onIncrement(item.id)}
                title="Log +1 completion today"
                className={`flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition ${
                  prog.isComplete
                    ? 'border border-emerald-500/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'bg-gradient-to-r from-fuchsia-600 to-cyan-600 text-white shadow hover:from-fuchsia-500 hover:to-cyan-500'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log</span>
              </button>
              <button
                onClick={() => setEditing(true)}
                title="Edit quest, frequency & target"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onDeleteItem(item.id)}
                title="Delete quest"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Progress Bar & 7-Day Activity */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-mono-num text-slate-300">
                <strong className="text-white">{prog.current}</strong> / {prog.target}{' '}
                {item.unit || 'tasks'} {prog.periodLabel}
              </span>
              <span className="font-mono-num text-[11px] text-slate-400">
                {prog.pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${theme.bar} transition-all duration-500`}
                style={{ width: `${prog.pct}%` }}
              />
            </div>

            {/* Last 7 days */}
            <div className="mt-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {last7.map((d) => {
                  const count = item.completedDates?.[d.key] || 0;
                  return (
                    <div
                      key={d.key}
                      title={`${d.key}: ${count} logged`}
                      className="flex flex-col items-center gap-0.5"
                    >
                      <div
                        className={`h-2.5 w-2.5 rounded-sm transition ${
                          count > 0
                            ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]'
                            : 'bg-slate-800'
                        }`}
                      />
                      <span className="text-[9px] text-slate-500">{d.label[0]}</span>
                    </div>
                  );
                })}
              </div>

              <button
                onClick={() => setExpanded((v) => !v)}
                className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
              >
                <span>Sub-quests ({item.subItems?.length || 0})</span>
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Sub-things Section */}
          {expanded && (
            <div className="mt-3 border-t border-slate-800/80 pt-3">
              {item.subItems && item.subItems.length > 0 && (
                <div className="mb-2.5 space-y-1.5">
                  {item.subItems.map((sub) => (
                    <div
                      key={sub.id}
                      className="group flex items-center justify-between rounded-lg bg-slate-900/60 px-2.5 py-1.5 text-xs"
                    >
                      <button
                        onClick={() => onToggleSubItem(item.id, sub.id)}
                        className="flex flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            sub.done
                              ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                              : 'border-slate-600 bg-slate-950 hover:border-fuchsia-400'
                          }`}
                        >
                          {sub.done && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span
                          className={
                            sub.done ? 'text-slate-500 line-through' : 'text-slate-200'
                          }
                        >
                          {sub.title}
                        </span>
                      </button>
                      <button
                        onClick={() => onDeleteSubItem(item.id, sub.id)}
                        title="Remove sub-quest"
                        className="opacity-0 transition group-hover:opacity-100 text-slate-500 hover:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddSub} className="flex gap-1.5">
                <input
                  type="text"
                  value={newSubTitle}
                  onChange={(e) => setNewSubTitle(e.target.value)}
                  placeholder="+ Add sub-thing (e.g. Dynamic Programming, Certificate...)"
                  className="flex-1 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-fuchsia-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-fuchsia-500/40 hover:text-white"
                >
                  Add
                </button>
              </form>
            </div>
          )}
        </>
      )}
    </div>
  );
}
