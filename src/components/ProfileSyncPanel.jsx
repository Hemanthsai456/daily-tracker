import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
} from 'lucide-react';
import { apiUrl } from '../utils/api';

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
  authToken,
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
      const res = await fetch(apiUrl('/api/inspect-profile'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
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
    <div className="clean-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-sky-400" />
          <h3 className="font-anime text-xs font-bold uppercase tracking-wider text-slate-200">
            Profile Sync
          </h3>
        </div>
        {section.lastSyncedAt && (
          <span className="flex items-center gap-1 text-[11px] text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Synced {new Date(section.lastSyncedAt).toLocaleTimeString()}
          </span>
        )}
      </div>

      <form onSubmit={handleInspect} className="mt-2.5 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder={PLATFORM_PLACEHOLDERS[section.platform] || PLATFORM_PLACEHOLDERS.custom}
          className="flex-1 rounded-xl border border-slate-700/80 bg-[#0d1117] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-500 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Inspecting...' : 'Inspect & Sync'}</span>
        </button>
      </form>

      {error && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {stats && (
        <div className="mt-3 space-y-2.5 border-t border-slate-800 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {stats.avatarUrl && (
                <img
                  src={stats.avatarUrl}
                  alt={stats.displayName}
                  className="h-8 w-8 rounded-full border border-slate-700 object-cover"
                />
              )}
              <div>
                <div className="text-xs font-bold text-white">{stats.displayName}</div>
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
                className="flex items-center gap-1 text-xs text-sky-400 hover:underline"
              >
                <span>Open Profile</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(stats.metrics || []).map((m, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-800 bg-[#0d1117] px-3 py-1.5"
              >
                <span className="text-[10px] text-slate-400">{m.label}: </span>
                <span className="font-mono-num text-xs font-bold text-white">{m.value}</span>
              </div>
            ))}
          </div>

          {stats.recentActivity && stats.recentActivity.length > 0 && (
            <div className="space-y-1 pt-1">
              {stats.recentActivity.slice(0, 3).map((act, i) => (
                <a
                  key={i}
                  href={act.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-slate-800/60"
                >
                  <span className="truncate">{act.title}</span>
                  <span className="ml-2 shrink-0 font-mono-num text-[11px] text-slate-400">
                    {act.subtitle}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
