import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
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
  isDateCounted,
  getLast7Days,
} from '../utils/trackerHelpers';

export default function QuestCard({
  item,
  color = 'sky',
  onIncrement,
  onDecrement,
  onUpdateItem,
  onDeleteItem,
  onToggleSubItem,
  onAddSubItem,
  onDeleteSubItem,
}) {
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newSubTitle, setNewSubTitle] = useState('');

  const [editTitle, setEditTitle] = useState(item.title);
  const [editFreq, setEditFreq] = useState(item.frequency);
  const [editTarget, setEditTarget] = useState(item.target);
  const [editTotalGoal, setEditTotalGoal] = useState(item.totalGoal || '');
  const [editUnit, setEditUnit] = useState(item.unit || 'tasks');
  const [editNotes, setEditNotes] = useState(item.notes || '');
  const [editChallengeUrl, setEditChallengeUrl] = useState(item.challengeUrl || '');

  const theme = COLOR_THEMES[color] || COLOR_THEMES.sky;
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
      totalGoal: editTotalGoal ? Math.max(1, Number(editTotalGoal)) : null,
      unit: editUnit.trim() || 'tasks',
      notes: editNotes.trim(),
      challengeUrl: editChallengeUrl.trim(),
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
      className={`clean-panel rounded-2xl p-4 transition ${
        prog.isComplete ? 'border-emerald-500/35' : 'hover:border-slate-700'
      }`}
    >
      {editing ? (
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-anime text-xs font-bold uppercase tracking-wider text-sky-400">
              Edit Quest & Target
            </span>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded p-1 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Schedule</label>
              <select
                value={editFreq}
                onChange={(e) => setEditFreq(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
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
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Overall Goal (opt.)
              </label>
              <input
                type="number"
                min={1}
                max={5000}
                value={editTotalGoal}
                onChange={(e) => setEditTotalGoal(e.target.value)}
                placeholder="e.g. 160"
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Unit</label>
              <input
                type="text"
                value={editUnit}
                onChange={(e) => setEditUnit(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
          />
          <input
            type="text"
            value={editChallengeUrl}
            onChange={(e) => setEditChallengeUrl(e.target.value)}
            placeholder="Quest / Challenge URL (optional)"
            className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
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
              className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
            >
              Save
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-semibold ${theme.badge}`}
                >
                  {freqMeta.badge}
                </span>
                {streak > 0 && (
                  <span className="flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono-num text-[10px] font-semibold text-amber-300">
                    <Flame className="h-3 w-3 text-amber-400" />
                    {streak}d
                  </span>
                )}
                {prog.isComplete && (
                  <span className="flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    DONE
                  </span>
                )}
              </div>

              <h3 className="mt-1.5 font-anime text-base font-bold text-white">
                {item.title}
              </h3>
              {item.notes && (
                <p className="mt-0.5 text-xs text-slate-400">{item.notes}</p>
              )}
              {item.challengeUrl && (
                <a
                  href={item.challengeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
                >
                  <span>Open Challenge Link</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onDecrement(item.id)}
                title="Decrease today's count"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#0d1117] text-slate-300 hover:border-slate-600 hover:text-white"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onIncrement(item.id)}
                title="Log +1 today"
                className={`flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition ${
                  prog.isComplete
                    ? 'border border-emerald-500/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                    : 'bg-sky-600 text-white hover:bg-sky-500'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log</span>
              </button>
              <button
                onClick={() => setEditing(true)}
                title="Edit quest & target"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0d1117] text-slate-400 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onDeleteItem(item.id)}
                title="Delete quest"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0d1117] text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono-num text-slate-300">
                <strong className="text-white">{prog.current}</strong> / {prog.target}{' '}
                {item.unit || 'tasks'} {prog.periodLabel}
                {item.totalGoal ? (
                  <span className="ml-2 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    Total:{' '}
                    {Object.entries(item.completedDates || {}).reduce(
                      (sum, [dateKey, v]) => sum + (isDateCounted(dateKey) ? Number(v) || 0 : 0),
                      0
                    )}{' '}
                    / {item.totalGoal}
                  </span>
                ) : null}
              </span>
              <span className="font-mono-num text-[11px] text-slate-400">{prog.pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-400 transition-all duration-300"
                style={{ width: `${prog.pct}%` }}
              />
            </div>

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
                        className={`h-2 w-2 rounded-xs ${
                          count > 0 ? 'bg-emerald-400' : 'bg-slate-800'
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
                <span>Sub-things ({item.subItems?.length || 0})</span>
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {expanded && (
            <div className="mt-3 border-t border-slate-800 pt-3">
              {item.subItems && item.subItems.length > 0 && (
                <div className="mb-2.5 space-y-1">
                  {item.subItems.map((sub) => (
                    <div
                      key={sub.id}
                      className="group flex items-center justify-between rounded-lg bg-[#0d1117]/70 px-2.5 py-1.5 text-xs"
                    >
                      <button
                        onClick={() => onToggleSubItem(item.id, sub.id)}
                        className="flex flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                            sub.done
                              ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                              : 'border-slate-600 bg-[#0d1117] hover:border-sky-400'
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
                        type="button"
                        onClick={() => onDeleteSubItem(item.id, sub.id)}
                        title="Remove sub-thing"
                        className="rounded p-1 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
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
                  placeholder="+ Add sub-thing..."
                  className="flex-1 rounded-lg border border-slate-800 bg-[#0d1117] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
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
