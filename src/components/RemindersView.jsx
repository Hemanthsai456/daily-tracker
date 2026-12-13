import { useState } from 'react';
import { Bell, Bot, Clock, Send, Sparkles } from 'lucide-react';
import { buildSmartSuggestions, getItemProgress } from '../utils/trackerHelpers';

export default function RemindersView({ state, onUpdateProfile, onOpenSettings }) {
  const [advice, setAdvice] = useState('');
  const [adviceMode, setAdviceMode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const suggestions = buildSmartSuggestions(state.sections);

  async function requestNotificationPermission() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      new Notification('KuroQuest System Armed', {
        body: 'Daily quest reminders are now active!',
      });
    }
  }

  async function askSensei() {
    setLoading(true);
    setError('');
    try {
      const summary = state.sections.map((sec) => ({
        section: sec.name,
        items: (sec.items || []).map((it) => {
          const p = getItemProgress(it);
          return {
            title: it.title,
            frequency: it.frequency,
            progress: `${p.current}/${p.target} ${it.unit || ''}`,
            complete: p.isComplete,
          };
        }),
      }));

      const res = await fetch('/api/ai-sensei', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          userApiKey: state.settings?.geminiApiKey || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to reach AI Sensei');
      }
      setAdvice(data.advice);
      setAdviceMode(data.mode);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="anime-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-anime text-2xl font-bold text-white">
              Kuro-Sensei & Smart Reminders
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Schedule browser notifications and get AI-powered or local quest recommendations.
            </p>
          </div>
          <button
            onClick={askSensei}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow hover:from-fuchsia-500 hover:to-cyan-500 disabled:opacity-50"
          >
            <Bot className="h-4 w-4" />
            <span>{loading ? 'Consulting Sensei...' : 'Generate Today’s Plan'}</span>
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {advice && (
          <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-anime text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Sparkles className="h-3.5 w-3.5" />
                Sensei Briefing ({adviceMode === 'gemini' ? 'Gemini AI' : 'Local Engine'})
              </span>
              {adviceMode === 'local' && (
                <button
                  onClick={onOpenSettings}
                  className="text-[11px] text-fuchsia-300 underline hover:text-fuchsia-200"
                >
                  Add GEMINI_API_KEY for AI coaching
                </button>
              )}
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-100">
              {advice}
            </p>
          </div>
        )}
      </div>

      {/* Browser Reminder Schedule */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="anime-panel rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-fuchsia-400" />
            <h3 className="font-anime text-base font-bold text-white">
              Daily Reminder Schedule
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Get a desktop notification if you still have pending daily quests at your chosen time.
          </p>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <span className="text-xs font-medium text-slate-200">Enable Daily Reminder</span>
              <input
                type="checkbox"
                checked={Boolean(state.profile?.remindersEnabled)}
                onChange={(e) =>
                  onUpdateProfile({ remindersEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-fuchsia-500"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <span className="text-xs font-medium text-slate-200">Reminder Time</span>
              <input
                type="time"
                value={state.profile?.reminderTime || '20:00'}
                onChange={(e) =>
                  onUpdateProfile({ reminderTime: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-white"
              />
            </div>

            <button
              onClick={requestNotificationPermission}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>
                {notifStatus === 'granted'
                  ? 'Test Desktop Notification'
                  : 'Enable Browser Notifications'}
              </span>
            </button>
          </div>
        </div>

        {/* Priority Queue */}
        <div className="anime-panel rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <Send className="h-4 w-4 text-cyan-400" />
            <h3 className="font-anime text-base font-bold text-white">
              Pending Quest Queue ({suggestions.length})
            </h3>
          </div>
          <div className="mt-3 space-y-2">
            {suggestions.length === 0 ? (
              <p className="text-xs text-emerald-300">
                Zero pending reminders — you’re ahead of schedule!
              </p>
            ) : (
              suggestions.map((s) => (
                <div
                  key={s.itemId}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs"
                >
                  <div className="font-semibold text-white">
                    [{s.sectionName}] {s.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{s.reason}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
