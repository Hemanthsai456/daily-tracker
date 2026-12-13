import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
} from 'lucide-react';

const PLATFORM_PLACEHOLDERS = {
  leetcode: 'https://leetcode.com/u/your_username',
  github: 'https://github.com/your_username',
  codechef: 'https://www.codechef.com/users/your_username',
  gfg: 'https://www.geeksforgeeks.org/user/your_username/',
  hackerrank: 'https://www.hackerrank.com/profile/your_username',
  kaggle: 'https://www.kaggle.com/your_username',
  huggingface: 'https://huggingface.co/your_username',
  custom: 'https://... (optional profile URL to inspect)',
};

export default function ProfileSyncPanel({
  section,
  githubToken,
  onSaveProfileUrl,
  onSyncComplete,
}) {
  const [urlInput, setUrlInput] = useState(section.profileUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setUrlInput(section.profileUrl || '');
    setError('');
  }, [section.id, section.profileUrl]);

  async function handleInspect(e) {
    if (e) e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError('Enter your profile URL or username first.');
      return;
    }
    onSaveProfileUrl(section.id, trimmed);
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/inspect-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: section.platform || 'custom',
          profileUrl: trimmed,
          githubToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not inspect profile');
      }
      onSyncComplete(section.id, data.stats);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const stats = section.syncedStats;

  return (
    <div className="anime-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-cyan-400" />
          <h3 className="font-anime text-sm font-bold uppercase tracking-wider text-white">
            Live Profile Inspector & Sync
          </h3>
        </div>
        {section.lastSyncedAt && (
          <span className="flex items-center gap-1 text-[11px] text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Synced {new Date(section.lastSyncedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      <form onSubmit={handleInspect} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={PLATFORM_PLACEHOLDERS[section.platform] || PLATFORM_PLACEHOLDERS.custom}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow transition hover:from-cyan-500 hover:to-fuchsia-500 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Inspecting...' : 'Inspect & Sync'}</span>
        </button>
      </form>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {stats && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex items-center gap-3">
              {stats.avatarUrl && (
                <img
                  src={stats.avatarUrl}
                  alt={stats.displayName}
                  className="h-10 w-10 rounded-full border border-cyan-500/40 object-cover"
                />
              )}
              <div>
                <div className="text-sm font-bold text-white">{stats.displayName}</div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  @{stats.username}
                </div>
              </div>
            </div>
            {stats.profileUrl && (
              <a
                href={stats.profileUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-cyan-300 hover:border-cyan-500/50 hover:bg-cyan-500/10"
              >
                <span>Open Profile</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(stats.metrics || []).map((m, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5"
              >
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  {m.label}
                </div>
                <div className="mt-1 font-mono-num text-sm font-bold text-white">
                  {m.value}
                </div>
              </div>
            ))}
          </div>

          {/* Recent Activity */}
          {stats.recentActivity && stats.recentActivity.length > 0 && (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Recent Account Activity
              </div>
              <div className="space-y-1.5">
                {stats.recentActivity.map((act, i) => (
                  <a
                    key={i}
                    href={act.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs transition hover:bg-slate-800/70"
                  >
                    <span className="truncate font-medium text-slate-200">{act.title}</span>
                    <span className="ml-2 shrink-0 font-mono-num text-[11px] text-slate-400">
                      {act.subtitle}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
