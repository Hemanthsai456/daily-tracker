import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { apiUrl } from '../utils/api';
import {
  DEFAULT_RULES,
  calculateStreak,
  getItemProgress,
  getMaiSenseiStatus,
  getRankInfo,
} from '../utils/trackerHelpers';

export default function MaiSenseiDrawer({
  open,
  onOpenChange,
  state,
  authToken,
}) {
  const rules = state.rules || DEFAULT_RULES;
  const mai = getMaiSenseiStatus(state.sections, rules, state.profile?.startDate);
  const rank = getRankInfo(state.profile?.xp || 0);

  const [messages, setMessages] = useState([
    { role: 'assistant', text: mai.message },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  function buildFullContext() {
    const sections = (state.sections || []).map((sec) => ({
      section: sec.name,
      platform: sec.platform,
      profileUrl: sec.profileUrl || null,
      syncedStats: sec.syncedStats
        ? {
            username: sec.syncedStats.username,
            metrics: sec.syncedStats.metrics,
            lastSyncedAt: sec.lastSyncedAt,
          }
        : null,
      quests: (sec.items || []).map((it) => {
        const p = getItemProgress(it);
        return {
          title: it.title,
          frequency: it.frequency,
          progress: `${p.current}/${p.target} ${it.unit || 'tasks'} ${p.periodLabel}`,
          complete: p.isComplete,
          streakDays: calculateStreak(it.completedDates),
          subItemsDone: (it.subItems || []).filter((s) => s.done).map((s) => s.title),
          subItemsPending: (it.subItems || []).filter((s) => !s.done).map((s) => s.title),
        };
      }),
    }));

    return {
      hunterName: state.profile?.hunterName || 'Hemanth',
      rank,
      rules,
      todayChecks: mai.todayChecks,
      lowDaysStreak: mai.lowDays,
      mood: mai.mood,
      sections,
    };
  }

  async function sendMessage(e) {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const nextHistory = [...messages, { role: 'user', text }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const fullContext = buildFullContext();
      const res = await fetch(apiUrl('/api/mai-sensei'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          message: text,
          history: nextHistory,
          todayChecks: mai.todayChecks,
          lowDays: mai.lowDays,
          rankInfo: rank,
          fullContext,
          userApiKey: state.settings?.geminiApiKey || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to reach Mai Sensei');
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: data.advice }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const dotColor =
    mai.mood === 'strict'
      ? 'bg-rose-400'
      : mai.mood === 'warning'
      ? 'bg-amber-400'
      : 'bg-emerald-400';

  return (
    <>
      {/* Top-Right Floating Mai Sensei Trigger */}
      <button
        onClick={() => onOpenChange(true)}
        title={`Mai Sensei (${mai.headline})`}
        className="fixed right-3 top-14 z-40 flex items-center gap-2 rounded-full border border-slate-700/90 bg-[#141923]/95 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:border-sky-500/60 hover:bg-[#192130] lg:top-4 lg:right-5"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dotColor}`} />
        </span>
        <MessageCircle className="h-4 w-4 text-sky-400" />
        <span className="hidden font-anime sm:inline">Mai Sensei</span>
      </button>

      {/* Slide-over Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#10151f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-anime text-sm font-bold text-white">
                    Mai Sensei
                  </h3>
                  <p className="text-[11px] text-slate-400">{mai.headline}</p>
                </div>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'assistant'
                      ? 'border border-slate-800 bg-[#141923] text-slate-200'
                      : 'ml-auto max-w-[85%] border border-sky-500/30 bg-sky-600/25 text-sky-100'
                  }`}
                >
                  <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {m.role === 'assistant' ? 'Mai Sensei' : state.profile?.hunterName || 'Hemanth'}
                  </div>
                  <div className="whitespace-pre-line">{m.text}</div>
                </div>
              ))}
              {loading && (
                <div className="text-xs text-slate-400">Mai Sensei is typing...</div>
              )}
              <div ref={endRef} />
            </div>

            {error && (
              <div className="mx-4 mb-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form
              onSubmit={sendMessage}
              className="flex gap-2 border-t border-slate-800 p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Mai Sensei anything about your progress..."
                className="flex-1 rounded-xl border border-slate-700/80 bg-[#0d1117] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
