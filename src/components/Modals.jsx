import { useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { COLOR_THEMES, FREQUENCY_OPTIONS } from '../utils/trackerHelpers';
import { ICON_MAP, SectionIcon } from './IconPicker';

const PLATFORM_TYPES = [
  { value: 'custom', label: 'Custom Track / Subject' },
  { value: 'leetcode', label: 'LeetCode (Auto-Inspect)' },
  { value: 'github', label: 'GitHub (Auto-Inspect)' },
  { value: 'codechef', label: 'CodeChef (Auto-Inspect)' },
  { value: 'gfg', label: 'GeeksforGeeks (Auto-Inspect)' },
  { value: 'hackerrank', label: 'HackerRank (Auto-Inspect)' },
  { value: 'kaggle', label: 'Kaggle' },
  { value: 'huggingface', label: 'Hugging Face' },
];

export function AddSectionModal({ open, onClose, onAdd }) {
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('custom');
  const [icon, setIcon] = useState('Sword');
  const [color, setColor] = useState('sky');
  const [profileUrl, setProfileUrl] = useState('');
  const [description, setDescription] = useState('');

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd({
      name: name.trim(),
      platform,
      icon,
      color,
      profileUrl: profileUrl.trim(),
      description: description.trim(),
    });
    setName('');
    setProfileUrl('');
    setDescription('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="clean-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-anime text-lg font-bold text-white">
            Add New Navbar Section
          </h3>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Section Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Codeforces, AtCoder, Cloud Labs..."
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Platform Type</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              >
                {PLATFORM_TYPES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Profile URL (optional)</label>
              <input
                type="text"
                value={profileUrl}
                onChange={(e) => setProfileUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(ICON_MAP).map((key) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setIcon(key)}
                  className={`rounded-lg border p-2 transition ${
                    icon === key
                      ? 'border-sky-500 bg-sky-500/20 text-white'
                      : 'border-slate-800 bg-[#0d1117] text-slate-400 hover:text-white'
                  }`}
                >
                  <SectionIcon name={key} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {Object.keys(COLOR_THEMES).map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] capitalize ${
                    color === c
                      ? `${COLOR_THEMES[c].badge} ring-1 ring-white/30`
                      : 'border-slate-800 bg-[#0d1117] text-slate-400'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short subtitle for this section"
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
            >
              Create Section
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AddQuestModal({ open, sectionName, onClose, onAdd }) {
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [target, setTarget] = useState(1);
  const [unit, setUnit] = useState('tasks');
  const [notes, setNotes] = useState('');
  const [subLines, setSubLines] = useState('');

  if (!open) return null;

  function handleFreqChange(val) {
    setFrequency(val);
    const meta = FREQUENCY_OPTIONS.find((f) => f.value === val);
    if (meta) setTarget(meta.defaultTarget);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    const subItems = subLines
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s, idx) => ({
        id: `sub-${Date.now()}-${idx}`,
        title: s,
        done: false,
      }));

    onAdd({
      title: title.trim(),
      frequency,
      target: Math.max(1, Number(target) || 1),
      unit: unit.trim() || 'tasks',
      notes: notes.trim(),
      subItems,
    });
    setTitle('');
    setNotes('');
    setSubLines('');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="clean-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-anime text-lg font-bold text-white">
            Add Thing to {sectionName}
          </h3>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Thing / Quest Name *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dynamic Programming, SQL Joins..."
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Schedule</label>
              <select
                value={frequency}
                onChange={(e) => handleFreqChange(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-2.5 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              >
                {FREQUENCY_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Target ({frequency === 'daily' ? 'per day' : 'per week'})
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Unit</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="problems / hrs"
                className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Sub-things (one per line, optional)
            </label>
            <textarea
              rows={3}
              value={subLines}
              onChange={(e) => setSubLines(e.target.value)}
              placeholder={"Sub-topic 1\nSub-topic 2"}
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any reminder or goal note..."
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
            >
              Add Thing
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SettingsModal({
  open,
  state,
  onClose,
  onSaveSettings,
  onExportJson,
  onImportJson,
  onResetDefaults,
}) {
  const [hunterName, setHunterName] = useState(state.profile?.hunterName || 'Hemanth');
  const [githubToken, setGithubToken] = useState(state.settings?.githubToken || '');
  const [geminiApiKey, setGeminiApiKey] = useState(state.settings?.geminiApiKey || '');
  const [minDailyChecks, setMinDailyChecks] = useState(state.rules?.minDailyChecks ?? 6);
  const [xpBelowMin, setXpBelowMin] = useState(state.rules?.xpBelowMin ?? 2);
  const [xpPerCheck, setXpPerCheck] = useState(state.rules?.xpPerCheck ?? 4);
  const [strictAfterLowDays, setStrictAfterLowDays] = useState(
    state.rules?.strictAfterLowDays ?? 5
  );

  if (!open) return null;

  function handleSave(e) {
    e.preventDefault();
    onSaveSettings({
      hunterName,
      githubToken,
      geminiApiKey,
      rules: {
        minDailyChecks: Math.max(1, Number(minDailyChecks) || 6),
        xpBelowMin: Math.max(0, Number(xpBelowMin) || 2),
        xpPerCheck: Math.max(1, Number(xpPerCheck) || 4),
        strictAfterLowDays: Math.max(1, Number(strictAfterLowDays) || 5),
      },
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="clean-panel w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-anime text-lg font-bold text-white">
            Settings & Optional API Keys
          </h3>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Display Name</label>
            <input
              type="text"
              value={hunterName}
              onChange={(e) => setHunterName(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              GitHub Token (Optional — higher API rate limit)
            </label>
            <input
              type="password"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder="ghp_... (or set GITHUB_TOKEN in .env)"
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Gemini API Key (Optional — for Mai Sensei tips)
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIza... (or set GEMINI_API_KEY in .env)"
              className="w-full rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Min Checks/Day</label>
              <input
                type="number"
                min={1}
                max={30}
                value={minDailyChecks}
                onChange={(e) => setMinDailyChecks(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d1117] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">XP Below Min</label>
              <input
                type="number"
                min={0}
                max={20}
                value={xpBelowMin}
                onChange={(e) => setXpBelowMin(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d1117] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">XP At/Above Min</label>
              <input
                type="number"
                min={1}
                max={50}
                value={xpPerCheck}
                onChange={(e) => setXpPerCheck(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d1117] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Strict After Days</label>
              <input
                type="number"
                min={1}
                max={30}
                value={strictAfterLowDays}
                onChange={(e) => setStrictAfterLowDays(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#0d1117] px-2.5 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export Backup
            </button>
            <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0d1117] px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              Import Backup
              <input
                type="file"
                accept="application/json"
                onChange={onImportJson}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={onResetDefaults}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
