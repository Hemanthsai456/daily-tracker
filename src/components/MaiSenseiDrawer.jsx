import { useEffect, useRef, useState } from 'react';
import {
  Brain,
  History,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiUrl } from '../utils/api';
import {
  DEFAULT_RULES,
  TRACKER_BASELINE_DATE,
  calculateStreak,
  getCheckedQuestTitles,
  getItemProgress,
  getMaiSenseiStatus,
  getMinChecksForDate,
  getRankInfo,
  isDateCounted,
  getTodayKey,
} from '../utils/trackerHelpers';

export default function MaiSenseiDrawer({
  open,
  onOpenChange,
  state,
  authToken,
  onUpdateMaiChat,
}) {
  const rules = state.rules || DEFAULT_RULES;
  const mai = getMaiSenseiStatus(state.sections, rules, state.profile?.startDate);
  const rank = getRankInfo(state.profile?.xp || 0);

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
    threads.find((t) => t.id === maiChat.activeThreadId) || threads[0];
  const memory = maiChat.memory || [];

  const [tab, setTab] = useState('chat'); // 'chat' | 'threads' | 'memory'
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  const displayMessages =
    activeThread?.messages?.length > 0
      ? activeThread.messages
      : [{ role: 'assistant', text: mai.message }];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [displayMessages.length, open, tab]);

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
          totalDaysLogged: Object.entries(it.completedDates || {}).filter(
            ([dateKey, v]) => isDateCounted(dateKey, { baseline: state.profile?.startDate || TRACKER_BASELINE_DATE }) && v > 0
          ).length,
          notes: it.notes || '',
          challengeUrl: it.challengeUrl || null,
          streakDays: calculateStreak(it.completedDates),
          subItemsDone: (it.subItems || []).filter((s) => s.done).map((s) => s.title),
          subItemsPending: (it.subItems || []).filter((s) => !s.done).map((s) => s.title),
        };
      }),
    }));

    const todayKey = getTodayKey();
    return {
      hunterName: state.profile?.hunterName || 'Hemanth',
      rank,
      rules,
      todayDate: todayKey,
      todayMinChecks: getMinChecksForDate(rules, todayKey),
      todayChecks: mai.todayChecks,
      checkedTodayTitles: getCheckedQuestTitles(state.sections, todayKey),
      lowDaysStreak: mai.lowDays,
      mood: mai.mood,
      sections,
    };
  }

  function createNewThread() {
    const id = `thread-${Date.now()}`;
    const newThread = {
      id,
      title: `Session ${threads.length + 1}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    onUpdateMaiChat({
      ...maiChat,
      activeThreadId: id,
      threads: [newThread, ...threads],
    });
    setTab('chat');
  }

  function selectThread(id) {
    onUpdateMaiChat({ ...maiChat, activeThreadId: id });
    setTab('chat');
  }

  function deleteThread(id) {
    const remaining = threads.filter((t) => t.id !== id);
    if (remaining.length === 0) {
      const fresh = {
        id: 'thread-default',
        title: 'Daily Check-In',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      onUpdateMaiChat({ ...maiChat, activeThreadId: fresh.id, threads: [fresh] });
      return;
    }
    onUpdateMaiChat({
      ...maiChat,
      activeThreadId:
        maiChat.activeThreadId === id ? remaining[0].id : maiChat.activeThreadId,
      threads: remaining,
    });
  }

  function removeMemory(idx) {
    onUpdateMaiChat({
      ...maiChat,
      memory: memory.filter((_, i) => i !== idx),
    });
  }

  async function sendMessage(e) {
    if (e) e.preventDefault();
    const text = input.trim();
    if (!text || loading || !activeThread) return;

    const baseMessages =
      activeThread.messages.length > 0
        ? activeThread.messages
        : [{ role: 'assistant', text: mai.message }];
    const nextMessages = [
      ...baseMessages,
      { role: 'user', text, ts: new Date().toISOString() },
    ];

    const autoTitle =
      activeThread.messages.length === 0
        ? text.slice(0, 28) + (text.length > 28 ? '…' : '')
        : activeThread.title;

    const updatedThreadsOptimistic = threads.map((t) =>
      t.id === activeThread.id
        ? { ...t, title: autoTitle, updatedAt: new Date().toISOString(), messages: nextMessages }
        : t
    );
    onUpdateMaiChat({ ...maiChat, threads: updatedThreadsOptimistic });

    setInput('');
    setLoading(true);
    setError('');

    try {
      const res = await fetch(apiUrl('/api/mai-sensei'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          message: text,
          history: nextMessages,
          memory,
          todayChecks: mai.todayChecks,
          lowDays: mai.lowDays,
          rankInfo: rank,
          fullContext: buildFullContext(),
          userApiKey: state.settings?.geminiApiKey || '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to reach Mai Sensei');
      }

      const finalMessages = [
        ...nextMessages,
        { role: 'assistant', text: data.advice, ts: new Date().toISOString() },
      ];
      const nextMemory =
        data.memoryNote && !memory.includes(data.memoryNote)
          ? [...memory, data.memoryNote].slice(-25)
          : memory;

      onUpdateMaiChat({
        ...maiChat,
        memory: nextMemory,
        threads: updatedThreadsOptimistic.map((t) =>
          t.id === activeThread.id
            ? { ...t, updatedAt: new Date().toISOString(), messages: finalMessages }
            : t
        ),
      });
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
        className="fixed right-3 top-14 z-40 flex items-center gap-2 rounded-full border border-slate-700/90 bg-[#141923]/95 px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md transition hover:border-sky-500/60 hover:bg-[#192130] lg:right-5 lg:top-4"
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${dotColor}`} />
        </span>
        <MessageCircle className="h-4 w-4 text-sky-400" />
        <span className="hidden font-anime sm:inline">Mai Sensei</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#10151f] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-anime text-sm font-bold text-white">Mai Sensei</h3>
                  <p className="text-[11px] text-slate-400">{mai.headline}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={createNewThread}
                  title="New chat thread"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setTab((t) => (t === 'threads' ? 'chat' : 'threads'))}
                  title="Chat threads"
                  className={`rounded-lg p-1.5 ${
                    tab === 'threads'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <History className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setTab((t) => (t === 'memory' ? 'chat' : 'memory'))}
                  title="Session memory"
                  className={`rounded-lg p-1.5 ${
                    tab === 'memory'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Brain className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onOpenChange(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Threads Tab */}
            {tab === 'threads' && (
              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Chat Threads ({threads.length})
                  </span>
                  <button
                    onClick={createNewThread}
                    className="flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    <Plus className="h-3 w-3" /> New Thread
                  </button>
                </div>
                {threads.map((t) => (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                      t.id === activeThread?.id
                        ? 'border-sky-500/40 bg-sky-500/10 text-white'
                        : 'border-slate-800 bg-[#141923] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <button
                      onClick={() => selectThread(t.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate font-semibold">{t.title}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {t.messages?.length || 0} messages ·{' '}
                        {new Date(t.updatedAt || t.createdAt).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      onClick={() => deleteThread(t.id)}
                      className="ml-2 rounded p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Memory Tab */}
            {tab === 'memory' && (
              <div className="flex-1 space-y-2 overflow-y-auto p-4">
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Session Memory ({memory.length})
                </div>
                <p className="text-[11px] text-slate-400">
                  Commitments, plans, and preferences Mai Sensei remembers across threads.
                </p>
                {memory.length === 0 ? (
                  <div className="rounded-xl border border-slate-800 bg-[#141923] p-4 text-xs text-slate-400">
                    No saved memory notes yet. Share your goals or schedule in chat and Mai Sensei will remember them.
                  </div>
                ) : (
                  memory.map((note, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-800 bg-[#141923] p-3 text-xs text-slate-200"
                    >
                      <span>{note}</span>
                      <button
                        onClick={() => removeMemory(idx)}
                        className="shrink-0 text-slate-500 hover:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Chat Tab */}
            {tab === 'chat' && (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {displayMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.role === 'assistant'
                          ? 'border border-slate-800 bg-[#141923] text-slate-200'
                          : 'ml-auto max-w-[85%] border border-sky-500/30 bg-sky-600/25 text-sky-100'
                      }`}
                    >
                      <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {m.role === 'assistant'
                          ? 'Mai Sensei'
                          : state.profile?.hunterName || 'Hemanth'}
                      </div>
                      <div className="whitespace-pre-line">{m.text}</div>
                    </div>
                  ))}
                  {loading && (
                    <div className="text-xs text-slate-400">Mai Sensei is thinking...</div>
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
                  className="flex items-end gap-2 border-t border-slate-800 p-3"
                >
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
                    placeholder="Talk to Mai Sensei... (Shift+Enter for new line)"
                    className="max-h-32 min-h-[38px] flex-1 resize-y rounded-xl border border-slate-700/80 bg-[#0d1117] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
