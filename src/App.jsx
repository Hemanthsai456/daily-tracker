import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Menu, Plus, Sparkles } from 'lucide-react';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import QuestCard from './components/QuestCard';
import ProfileSyncPanel from './components/ProfileSyncPanel';
import RemindersView from './components/RemindersView';
import {
  AddQuestModal,
  AddSectionModal,
  SettingsModal,
} from './components/Modals';
import { SectionIcon } from './components/IconPicker';
import {
  COLOR_THEMES,
  FREQUENCY_OPTIONS,
  getItemProgress,
  getTodayKey,
} from './utils/trackerHelpers';

const LOCAL_CACHE_KEY = 'kuroquest_state_v1';

export default function App() {
  const [state, setState] = useState(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [freqFilter, setFreqFilter] = useState('all');

  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [addQuestOpen, setAddQuestOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState('');

  const saveTimerRef = useRef(null);
  const lastNotifiedDateRef = useRef('');

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }

  // Load state from backend API
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) throw new Error('API unavailable');
        const data = await res.json();
        setState(data);
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
      } catch {
        const cached = localStorage.getItem(LOCAL_CACHE_KEY);
        if (cached) {
          setState(JSON.parse(cached));
        }
      }
    }
    load();
  }, []);

  // Persist state changes
  useEffect(() => {
    if (!state) return;
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      }).catch(() => {});
    }, 300);
  }, [state]);

  // Reminder ticker (checks every 30s)
  useEffect(() => {
    const id = setInterval(() => {
      if (!state?.profile?.remindersEnabled) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const today = getTodayKey();

      if (hhmm === state.profile.reminderTime && lastNotifiedDateRef.current !== today) {
        lastNotifiedDateRef.current = today;
        const pendingDaily = state.sections
          .flatMap((s) => s.items || [])
          .filter((it) => it.frequency === 'daily' && !getItemProgress(it).isComplete).length;

        if (pendingDaily > 0) {
          new Notification('KuroQuest Daily Reminder', {
            body: `Hunter, you still have ${pendingDaily} daily quest(s) left today!`,
          });
        }
      }
    }, 30000);
    return () => clearInterval(id);
  }, [state]);

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080910] text-slate-300">
        <div className="flex items-center gap-3 font-anime text-lg">
          <Sparkles className="h-5 w-5 animate-spin text-fuchsia-400" />
          Initializing KuroQuest System...
        </div>
      </div>
    );
  }

  const activeSection = state.sections.find((s) => s.id === activeView);

  function fireConfetti() {
    confetti({
      particleCount: 55,
      spread: 65,
      origin: { y: 0.7 },
      colors: ['#d946ef', '#06b6d4', '#f59e0b', '#10b981'],
    });
  }

  function handleIncrementItem(sectionId, itemId) {
    const today = getTodayKey();
    let justCompleted = false;

    setState((prev) => {
      const nextSections = prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((it) => {
            if (it.id !== itemId) return it;
            const before = getItemProgress(it).isComplete;
            const prevCount = it.completedDates?.[today] || 0;
            const updated = {
              ...it,
              completedDates: { ...it.completedDates, [today]: prevCount + 1 },
            };
            const after = getItemProgress(updated).isComplete;
            if (!before && after) justCompleted = true;
            return updated;
          }),
        };
      });

      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: (prev.profile?.xp || 0) + 25,
        },
        sections: nextSections,
      };
    });

    if (justCompleted) {
      fireConfetti();
      showToast('Quest Target Cleared! +25 XP');
    } else {
      showToast('+1 Logged (+25 XP)');
    }
  }

  function handleDecrementItem(sectionId, itemId) {
    const today = getTodayKey();
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((it) => {
            if (it.id !== itemId) return it;
            const prevCount = it.completedDates?.[today] || 0;
            if (prevCount <= 0) return it;
            return {
              ...it,
              completedDates: { ...it.completedDates, [today]: prevCount - 1 },
            };
          }),
        };
      }),
    }));
  }

  function handleUpdateItem(sectionId, itemId, patch) {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              items: sec.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
            }
      ),
    }));
    showToast('Quest updated');
  }

  function handleDeleteItem(sectionId, itemId) {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              items: sec.items.filter((it) => it.id !== itemId),
            }
      ),
    }));
    showToast('Quest removed');
  }

  function handleToggleSubItem(sectionId, itemId, subId) {
    let awarded = false;
    setState((prev) => {
      const sections = prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((it) => {
            if (it.id !== itemId) return it;
            return {
              ...it,
              subItems: (it.subItems || []).map((sub) => {
                if (sub.id !== subId) return sub;
                if (!sub.done) awarded = true;
                return { ...sub, done: !sub.done };
              }),
            };
          }),
        };
      });
      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: (prev.profile?.xp || 0) + (awarded ? 10 : 0),
        },
        sections,
      };
    });
  }

  function handleAddSubItem(sectionId, itemId, title) {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              items: sec.items.map((it) =>
                it.id !== itemId
                  ? it
                  : {
                      ...it,
                      subItems: [
                        ...(it.subItems || []),
                        { id: `sub-${Date.now()}`, title, done: false },
                      ],
                    }
              ),
            }
      ),
    }));
  }

  function handleDeleteSubItem(sectionId, itemId, subId) {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              items: sec.items.map((it) =>
                it.id !== itemId
                  ? it
                  : {
                      ...it,
                      subItems: (it.subItems || []).filter((s) => s.id !== subId),
                    }
              ),
            }
      ),
    }));
  }

  function handleAddSection(payload) {
    const newSec = {
      id: `sec-${Date.now()}`,
      name: payload.name,
      platform: payload.platform,
      icon: payload.icon,
      color: payload.color,
      profileUrl: payload.profileUrl,
      description: payload.description || 'Custom quest track',
      syncedStats: null,
      lastSyncedAt: null,
      items: [],
    };
    setState((prev) => ({
      ...prev,
      sections: [...prev.sections, newSec],
    }));
    setActiveView(newSec.id);
    showToast(`Added "${newSec.name}" to navbar`);
  }

  function handleDeleteSection(sectionId) {
    const target = state.sections.find((s) => s.id === sectionId);
    if (!target) return;
    if (!window.confirm(`Remove "${target.name}" section and all its quests?`)) return;

    setState((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== sectionId),
    }));
    if (activeView === sectionId) setActiveView('dashboard');
    showToast(`Removed "${target.name}"`);
  }

  function handleAddQuest(payload) {
    if (!activeSection) return;
    const newItem = {
      id: `item-${Date.now()}`,
      title: payload.title,
      frequency: payload.frequency,
      target: payload.target,
      unit: payload.unit,
      notes: payload.notes,
      completedDates: {},
      subItems: payload.subItems || [],
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== activeSection.id
          ? sec
          : { ...sec, items: [...(sec.items || []), newItem] }
      ),
    }));
    showToast(`Added quest "${newItem.title}"`);
  }

  function handleSaveProfileUrl(sectionId, url) {
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId ? sec : { ...sec, profileUrl: url }
      ),
    }));
  }

  function handleSyncComplete(sectionId, stats) {
    const today = getTodayKey();
    setState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        let updatedItems = sec.items;
        // If live platform reports activity today (e.g. LeetCode solved today or GitHub commits today),
        // auto-update the first daily quest if its count is lower than todaySignal
        if (stats.todaySignal > 0 && Array.isArray(sec.items)) {
          let applied = false;
          updatedItems = sec.items.map((it) => {
            if (!applied && it.frequency === 'daily') {
              applied = true;
              const current = it.completedDates?.[today] || 0;
              if (stats.todaySignal > current) {
                return {
                  ...it,
                  completedDates: { ...it.completedDates, [today]: stats.todaySignal },
                };
              }
            }
            return it;
          });
        }
        return {
          ...sec,
          syncedStats: stats,
          lastSyncedAt: new Date().toISOString(),
          items: updatedItems,
        };
      }),
    }));
    showToast(
      stats.todaySignal > 0
        ? `Profile synced! Auto-logged ${stats.todaySignal} today.`
        : 'Profile stats synced!'
    );
  }

  function handleSaveSettings({ hunterName, githubToken, geminiApiKey }) {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, hunterName: hunterName || 'Shadow Coder' },
      settings: { ...prev.settings, githubToken, geminiApiKey },
    }));
    showToast('Settings saved');
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kuroquest-backup-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed.sections)) throw new Error('Invalid backup');
        setState(parsed);
        showToast('Backup imported!');
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
  }

  async function handleResetDefaults() {
    if (!window.confirm('Reset all sections and quests to default template?')) return;
    const res = await fetch('/api/reset', { method: 'POST' });
    const fresh = await res.json();
    setState(fresh);
    setActiveView('dashboard');
    setSettingsOpen(false);
    showToast('Reset to defaults');
  }

  const filteredItems = activeSection
    ? (activeSection.items || []).filter(
        (it) => freqFilter === 'all' || it.frequency === freqFilter
      )
    : [];

  return (
    <div className="flex min-h-screen text-slate-100">
      <Sidebar
        state={state}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setFreqFilter('all');
        }}
        onOpenAddSection={() => setAddSectionOpen(true)}
        onDeleteSection={handleDeleteSection}
        onOpenSettings={() => setSettingsOpen(true)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-800/80 bg-[#080910]/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-800 p-2 text-slate-300"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-anime text-base font-bold text-white">
            KURO<span className="text-fuchsia-400">QUEST</span>
          </span>
          <button
            onClick={() => setAddSectionOpen(true)}
            className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 px-2.5 py-1.5 text-xs font-semibold text-fuchsia-300"
          >
            + Section
          </button>
        </header>

        <div className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {activeView === 'dashboard' && (
            <DashboardView
              state={state}
              onSelectSection={(id) => setActiveView(id)}
              onIncrementItem={handleIncrementItem}
              onOpenReminders={() => setActiveView('reminders')}
            />
          )}

          {activeView === 'reminders' && (
            <RemindersView
              state={state}
              onUpdateProfile={(patch) =>
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, ...patch },
                }))
              }
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeSection && (
            <div className="space-y-6">
              {/* Section Header */}
              <div className="anime-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl border ${
                      (COLOR_THEMES[activeSection.color] || COLOR_THEMES.fuchsia).badge
                    }`}
                  >
                    <SectionIcon name={activeSection.icon} className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-anime text-2xl font-bold text-white">
                      {activeSection.name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {activeSection.description || 'Manage quests, sub-quests & targets'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setAddQuestOpen(true)}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow hover:from-fuchsia-500 hover:to-cyan-500"
                >
                  <Plus className="h-4 w-4" />
                  Add Thing / Quest
                </button>
              </div>

              {/* Live Profile Inspector */}
              <ProfileSyncPanel
                section={activeSection}
                githubToken={state.settings?.githubToken}
                onSaveProfileUrl={handleSaveProfileUrl}
                onSyncComplete={handleSyncComplete}
              />

              {/* Schedule Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setFreqFilter('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    freqFilter === 'all'
                      ? 'bg-fuchsia-600 text-white'
                      : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                  }`}
                >
                  All ({activeSection.items?.length || 0})
                </button>
                {FREQUENCY_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFreqFilter(f.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      freqFilter === f.value
                        ? 'bg-cyan-600 text-white'
                        : 'border border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Quest Cards */}
              {filteredItems.length === 0 ? (
                <div className="anime-panel rounded-2xl p-8 text-center">
                  <p className="text-sm text-slate-400">
                    No quests in this filter yet. Click{' '}
                    <strong className="text-fuchsia-300">Add Thing / Quest</strong> to create one!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {filteredItems.map((item) => (
                    <QuestCard
                      key={item.id}
                      item={item}
                      color={activeSection.color}
                      onIncrement={(id) => handleIncrementItem(activeSection.id, id)}
                      onDecrement={(id) => handleDecrementItem(activeSection.id, id)}
                      onUpdateItem={(id, patch) =>
                        handleUpdateItem(activeSection.id, id, patch)
                      }
                      onDeleteItem={(id) => handleDeleteItem(activeSection.id, id)}
                      onToggleSubItem={(id, subId) =>
                        handleToggleSubItem(activeSection.id, id, subId)
                      }
                      onAddSubItem={(id, title) =>
                        handleAddSubItem(activeSection.id, id, title)
                      }
                      onDeleteSubItem={(id, subId) =>
                        handleDeleteSubItem(activeSection.id, id, subId)
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <AddSectionModal
        open={addSectionOpen}
        onClose={() => setAddSectionOpen(false)}
        onAdd={handleAddSection}
      />

      <AddQuestModal
        open={addQuestOpen}
        sectionName={activeSection?.name || ''}
        onClose={() => setAddQuestOpen(false)}
        onAdd={handleAddQuest}
      />

      <SettingsModal
        open={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onSaveSettings={handleSaveSettings}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetDefaults={handleResetDefaults}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-fuchsia-500/40 bg-[#121528]/95 px-4 py-2.5 font-anime text-xs font-bold text-white shadow-xl shadow-fuchsia-500/15">
          {toast}
        </div>
      )}
    </div>
  );
}
