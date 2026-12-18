import { useState } from 'react';
import { Bell, Clock, Send, Sparkles } from 'lucide-react';
import { apiUrl } from '../utils/api';
import {
  DEFAULT_RULES,
  buildAiTrackerContext,
  getMaiSenseiStatus,
  getMinChecksForDate,
  getRankInfo,
  getTodayKey,
} from '../utils/trackerHelpers';

export default function RemindersView({
  state,
  authToken,
  ephemeralGeminiKey = '',
  onUpdateProfile,
  onUpdateMaiChat,
}) {
  const rules = state.rules || DEFAULT_RULES;
  const mai = getMaiSenseiStatus(state.sections, rules, state.profile?.startDate);
  const rank = getRankInfo(state.profile?.xp || 0);
  const todayKey = getTodayKey();
  const todayThreshold = getMinChecksForDate(rules, todayKey);

  const maiChat = state.maiChat || {
    activeThreadId: 'thread-default',
    memory: [],
    threads: [
      {
        id: 'thread-default',
        title: 'Daily Check-In',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      },
    ],
  };
  const threads = maiChat.threads || [];
  const activeThread =
    threads.find((t) => t.id === maiChat.activeThreadId) || threads[0] || {
      id: 'thread-default',
      title: 'Daily Check-In',
      messages: [],
    };
  const memory = maiChat.memory || [];
  const messages =
    activeThread?.messages?.length > 0
      ? activeThread.messages
      : [{ role: 'assistant', text: mai.message }];

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  async function requestNotificationPermission() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
    if (perm === 'granted') {
      new Notification('Mai Tracker Reminders Active', {
        body:
          mai.todayChecks <= todayThreshold
            ? mai.message
            : `Reminders armed. Keep hitting ${todayThreshold + 1}+ checks daily!`,
      });
    }
  }

  function commitMessages(nextMessages, newMemoryNote = null) {
    if (!onUpdateMaiChat) return;
    const nextThreads = threads.map((t) =>
      t.id !== activeThread.id
        ? t
        : {
            ...t,
            updatedAt: new Date().toISOString(),
            messages: nextMessages,
          }
    );
    const nextMemory =
      newMemoryNote && !memory.includes(newMemoryNote)
        ? [...memory, newMemoryNote].slice(-40)
        : memory;
    onUpdateMaiChat({
      ...maiChat,
      activeThreadId: activeThread.id,
      threads: nextThreads,
      memory: nextMemory,
    });
  }

  async function sendMessage(e) {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text && messages.length > 0 && loading) return;

    const nextHistory = text
      ? [...messages, { role: 'user', text }]
      : messages;
    if (text) {
      commitMessages(nextHistory);
      setInput('');
    }

    setLoading(true);
    setError('');
    try {
      const fullContext = buildAiTrackerContext(state);
      const summary = fullContext.sections.map((sec) => ({
        section: sec.section,
        items: sec.quests.map((q) => ({
          title: q.title,
          frequency: q.frequency,
          progress: q.progress,
          totalDaysLogged: q.totalDaysLogged,
          monthlyCompletedDays: q.monthlyCompletedDays,
        })),
      }));

      const res = await fetch(apiUrl('/api/mai-sensei'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
          memory,
          todayChecks: fullContext.todayChecks,
          lowDays: fullContext.lowDaysStreak,
          rankInfo: fullContext.rank,
          fullContext,
          summary,
          userApiKey: ephemeralGeminiKey || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to reach Mai Sensei');
      }
      commitMessages(
        [...nextHistory, { role: 'assistant', text: data.advice }],
        data.memoryNote || null
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const moodBadge =
    mai.mood === 'strict'
      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
      : mai.mood === 'warning'
      ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';

  return (
    <div className="space-y-5">
      {/* Mai Sensei Conversation */}
      <div className="clean-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h2 className="font-anime text-lg font-bold text-white">Mai Sensei</h2>
          </div>
          <span className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${moodBadge}`}>
            {mai.headline}
          </span>
        </div>

        <div className="mt-3 max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                m.role === 'assistant'
                  ? 'border border-slate-800 bg-[#0d1117] text-slate-200'
                  : 'ml-auto max-w-[85%] bg-sky-600/25 border border-sky-500/30 text-sky-100'
              }`}
            >
              <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {m.role === 'assistant' ? 'Mai Sensei' : 'You'}
              </div>
              <div className="whitespace-pre-line">{m.text}</div>
            </div>
          ))}
        </div>

        {error && (
          <div className="mt-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={sendMessage} className="mt-3 flex items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={
              mai.todayChecks <= todayThreshold
                ? 'Reply to Mai Sensei (Shift+Enter for new line)...'
                : 'Chat with Mai Sensei (Shift+Enter for new line)...'
            }
            className="max-h-32 min-h-[38px] flex-1 resize-y rounded-xl border border-slate-700/80 bg-[#0d1117] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="flex h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{loading ? '...' : 'Send'}</span>
          </button>
        </form>
      </div>

      {/* Daily Browser Reminders */}
      <div className="clean-panel rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-sky-400" />
          <h3 className="font-anime text-base font-bold text-white">
            Daily Reminder Schedule
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Notifies you if today’s check-ins are ≤ 6 at your scheduled time.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0d1117] px-3.5 py-2.5 text-xs text-slate-200">
            <span>Enable Daily Reminder</span>
            <input
              type="checkbox"
              checked={Boolean(state.profile?.remindersEnabled)}
              onChange={(e) =>
                onUpdateProfile({ remindersEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-sky-500"
            />
          </label>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0d1117] px-3.5 py-2 text-xs text-slate-200">
            <span>Reminder Time</span>
            <input
              type="time"
              value={state.profile?.reminderTime || '20:00'}
              onChange={(e) =>
                onUpdateProfile({ reminderTime: e.target.value })
              }
              className="rounded-lg border border-slate-700 bg-[#141923] px-2 py-1 text-xs text-white"
            />
          </div>
        </div>

        <button
          onClick={requestNotificationPermission}
          className="mt-3 flex items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
        >
          <Bell className="h-3.5 w-3.5" />
          <span>
            {notifStatus === 'granted'
              ? 'Send Test Notification'
              : 'Enable Browser Notifications'}
          </span>
        </button>
      </div>
    </div>
  );
}
