import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Menu, Plus, Sparkles } from 'lucide-react';
import LoginView from './components/LoginView';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import CheckInView from './components/CheckInView';
import QuestCard from './components/QuestCard';
import ProfileSyncPanel from './components/ProfileSyncPanel';
import ProfileModal from './components/ProfileModal';
import RemindersView from './components/RemindersView';
import MaiSenseiDrawer from './components/MaiSenseiDrawer';
import {
  AddQuestModal,
  AddSectionModal,
  SettingsModal,
} from './components/Modals';
import { SectionIcon } from './components/IconPicker';
import {
  apiUrl,
  clearStoredToken,
  getStoredToken,
  saveStoredToken,
} from './utils/api';
import {
  COLOR_THEMES,
  DEFAULT_RULES,
  FREQUENCY_OPTIONS,
  getChecksForDate,
  getItemProgress,
  getMaiSenseiStatus,
  getMinChecksForDate,
  getTodayKey,
  normalizeState,
  recomputeTotalXp,
} from './utils/trackerHelpers';
import { createSaveCoordinator } from './utils/saveCoordinator';

const LOCAL_CACHE_KEY = 'mai_tracker_state_v1';
const UNSAVED_FLAG_KEY = 'mai_tracker_unsaved_v1';

export default function App() {
  const [authToken, setAuthToken] = useState(() => getStoredToken());
  const [state, setState] = useState(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [freqFilter, setFreqFilter] = useState('all');

  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [addQuestOpen, setAddQuestOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [maiOpen, setMaiOpen] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [toast, setToast] = useState('');
  const [persistenceWarning, setPersistenceWarning] = useState('');
  const [persistenceMode, setPersistenceMode] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const [unsavedConflict, setUnsavedConflict] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveRetrying, setSaveRetrying] = useState(false);

  const lastNotifiedDateRef = useRef('');
  const dirtyRef = useRef(false);
  const autoSyncedRef = useRef(false);
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const serverVersionRef = useRef(1);
  const saveCoordinatorRef = useRef(null);

  if (!saveCoordinatorRef.current) {
    saveCoordinatorRef.current = createSaveCoordinator({
      saveFn: async (payload) => {
        const res = await fetch(apiUrl('/api/state'), {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authTokenRef.current}`,
          },
          body: JSON.stringify({
            state: payload,
            expectedVersion: serverVersionRef.current,
          }),
          keepalive: true,
        });
        const data = await res.json().catch(() => ({}));
        return { ok: res.ok, status: res.status, data };
      },
      onSuccess: ({ allSaved, result }) => {
        if (typeof result?.data?.version === 'number') {
          serverVersionRef.current = result.data.version;
        }
        setSaveError('');
        setSaveRetrying(false);
        if (allSaved) {
          dirtyRef.current = false;
          localStorage.removeItem(UNSAVED_FLAG_KEY);
        }
      },
      onUnauthorized: () => {
        setSaveError('');
        setSaveRetrying(false);
        handleSessionExpired(
          'Session expired while saving. Sign in again — your unsaved changes are preserved locally.'
        );
      },
      onConflict: () => {
        dirtyRef.current = true;
        localStorage.setItem(UNSAVED_FLAG_KEY, '1');
        setSaveRetrying(false);
        setSaveError(
          'Version conflict: newer data exists on the server. Your local changes are preserved.'
        );
      },
      onError: ({ willRetry }) => {
        dirtyRef.current = true;
        localStorage.setItem(UNSAVED_FLAG_KEY, '1');
        setSaveRetrying(willRetry);
        setSaveError(
          willRetry
            ? 'Cloud save failed — retrying automatically (your changes are preserved locally).'
            : 'Cloud save failed — your changes are preserved locally. Click Retry Save to sync.'
        );
      },
    });
  }

  function updateTrackerState(updater) {
    dirtyRef.current = true;
    localStorage.setItem(UNSAVED_FLAG_KEY, '1');
    saveCoordinatorRef.current.markDirty();
    setUnsavedConflict(null);
    setState(updater);
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  function handleLoginSuccess(token, _username, ttlSeconds) {
    saveStoredToken(token, ttlSeconds);
    setSessionNotice('');
    setAuthToken(token);
  }

  function handleSessionExpired(message) {
    saveCoordinatorRef.current?.clearTimers();
    clearStoredToken();
    setSessionNotice(
      message || 'Session expired. Sign in again — your local changes are preserved.'
    );
    setAuthToken('');
    setState(null);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if (authToken) {
        const res = await fetch(apiUrl('/api/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) {
          showToast('Logout failed — could not revoke session. Please retry.');
          return;
        }
      }
      clearStoredToken();
      setSessionNotice('');
      setAuthToken('');
      setState(null);
    } catch {
      showToast('Logout failed — network error. Please retry.');
    } finally {
      setLoggingOut(false);
    }
  }

  function hasUserData(data) {
    if (!data || !Array.isArray(data.sections)) return false;
    if ((data.profile?.xp || 0) > 0) return true;
    if ((data.maiChat?.memory?.length || 0) > 0) return true;
    if ((data.maiChat?.threads || []).some((t) => (t.messages?.length || 0) > 0)) return true;
    return data.sections.some(
      (s) =>
        Boolean(s.profileUrl) ||
        (s.items || []).some((it) => Object.keys(it.completedDates || {}).length > 0)
    );
  }

  // Load state from server (single source of truth across all devices)
  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;

    async function loadFromServer() {
      try {
        const [res, healthRes] = await Promise.all([
          fetch(apiUrl('/api/state'), {
            cache: 'no-store',
            headers: { Authorization: `Bearer ${authToken}` },
          }),
          fetch(apiUrl('/api/health'), {
            headers: { Authorization: `Bearer ${authToken}` },
          }).catch(() => null),
        ]);
        if (res.status === 401) {
          const errData = await res.json().catch(() => ({}));
          handleSessionExpired(
            errData.code === 'SESSION_EXPIRED'
              ? 'Your session expired. Sign in again — any local changes are preserved.'
              : 'Please sign in again to continue.'
          );
          return;
        }
        if (!res.ok) throw new Error('API unavailable');
        const envelope = await res.json();
        const raw = envelope && envelope.state && typeof envelope.version === 'number' ? envelope.state : envelope;
        if (typeof envelope?.version === 'number') {
          serverVersionRef.current = envelope.version;
        }
        const normalized = normalizeState(raw);

        if (healthRes && healthRes.ok) {
          const h = await healthRes.json();
          setPersistenceMode(h.persistenceMode || '');
          if (h.isServerless && (h.persistenceMode === 'ephemeral-tmp' || h.persistenceMode === 'unavailable')) {
            setPersistenceWarning(
              h.persistenceError || 'Durable cloud storage is currently unavailable.'
            );
          } else {
            setPersistenceWarning('');
          }
        }

        const cachedRaw = localStorage.getItem(LOCAL_CACHE_KEY);
        const cached = cachedRaw ? normalizeState(JSON.parse(cachedRaw)) : null;
        const hasUnsavedLocal = localStorage.getItem(UNSAVED_FLAG_KEY) === '1';

        if (!cancelled) {
          if (hasUnsavedLocal && cached && Array.isArray(cached.sections)) {
            if (JSON.stringify(cached) === JSON.stringify(normalized)) {
              dirtyRef.current = false;
              saveCoordinatorRef.current.markClean(normalized);
              localStorage.removeItem(UNSAVED_FLAG_KEY);
              setUnsavedConflict(null);
              setState(normalized);
            } else if (!hasUserData(normalized)) {
              dirtyRef.current = true;
              saveCoordinatorRef.current.markDirty(cached);
              setUnsavedConflict(null);
              setState(cached);
            } else {
              // Preserve unsaved local changes without silently overwriting either side
              dirtyRef.current = false;
              saveCoordinatorRef.current.markClean(cached);
              setUnsavedConflict({ serverState: normalized });
              setState(cached);
            }
          } else if (!hasUserData(normalized) && cached && hasUserData(cached)) {
            dirtyRef.current = true;
            saveCoordinatorRef.current.markDirty(cached);
            setState(cached);
          } else {
            dirtyRef.current = false;
            saveCoordinatorRef.current.markClean(normalized);
            localStorage.removeItem(UNSAVED_FLAG_KEY);
            setUnsavedConflict(null);
            setState(normalized);
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
          }
        }
      } catch {
        if (!cancelled) {
          const cached = localStorage.getItem(LOCAL_CACHE_KEY);
          if (cached) setState(normalizeState(JSON.parse(cached)));
        }
      }
    }

    loadFromServer();
    const onFocus = () => {
      if (!dirtyRef.current) loadFromServer();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
    };
  }, [authToken]);

  // Persist state changes immediately and flush on tab close/hide
  useEffect(() => {
    if (!state || !authToken || !dirtyRef.current) return;
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));

    const coordinator = saveCoordinatorRef.current;
    coordinator.setPayload(state);
    coordinator.scheduleDebouncedSave(100);

    const onPageHide = () => {
      coordinator.flush();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [state, authToken]);

  // Reminder ticker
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
        const rules = state.rules || DEFAULT_RULES;
        const mai = getMaiSenseiStatus(state.sections, rules, state.profile?.startDate);
        if (mai.todayChecks <= getMinChecksForDate(rules, today)) {
          new Notification(`Mai Sensei (${mai.headline})`, {
            body: mai.message,
          });
        }
      }
    }, 30000);
    return () => clearInterval(id);
  }, [state]);

  async function syncAllProfiles({ silent = false } = {}) {
    if (!state || !authToken || syncingAll) return;
    const toSync = (state.sections || []).filter((s) => Boolean(s.profileUrl));
    if (toSync.length === 0) {
      if (!silent) showToast('No profile URLs linked yet');
      return;
    }
    setSyncingAll(true);
    let okCount = 0;
    try {
      await Promise.allSettled(
        toSync.map(async (sec) => {
          const res = await fetch(apiUrl('/api/inspect-profile'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              platform: sec.platform || 'custom',
              profileUrl: sec.profileUrl,
            }),
          });
          const data = await res.json();
          if (res.ok && data.ok && data.stats) {
            okCount += 1;
            handleSyncComplete(sec.id, data.stats, { quiet: true });
          }
        })
      );
      if (!silent) {
        showToast(`Synced ${okCount}/${toSync.length} linked profile(s)`);
      }
    } finally {
      setSyncingAll(false);
    }
  }

  // Automatic background sync on load + every 15 minutes
  useEffect(() => {
    if (!state || !authToken) return;
    if (!autoSyncedRef.current) {
      autoSyncedRef.current = true;
      const fifteenMinAgo = Date.now() - 15 * 60 * 1000;
      const hasStale = (state.sections || []).some(
        (s) =>
          s.profileUrl &&
          (!s.lastSyncedAt || new Date(s.lastSyncedAt).getTime() < fifteenMinAgo)
      );
      if (hasStale) syncAllProfiles({ silent: true });
    }
    const timer = setInterval(() => {
      syncAllProfiles({ silent: true });
    }, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [state?.sections?.length, authToken]);

  if (!authToken) {
    return <LoginView onLoginSuccess={handleLoginSuccess} notice={sessionNotice} />;
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d1117] text-slate-300">
        <div className="flex items-center gap-3 font-anime text-base">
          <Sparkles className="h-5 w-5 animate-spin text-sky-400" />
          Loading Mai Tracker...
        </div>
      </div>
    );
  }

  const activeSection = state.sections.find((s) => s.id === activeView);

  function fireConfetti() {
    confetti({
      particleCount: 45,
      spread: 60,
      origin: { y: 0.72 },
      colors: ['#38bdf8', '#fb7185', '#f59e0b', '#34d399'],
    });
  }

  function calcDailyXp(checkCount, rules = state?.rules || DEFAULT_RULES, dateKey = getTodayKey()) {
    if (checkCount <= 0) return 0;
    const minChecks = getMinChecksForDate(rules, dateKey);
    const xpNormal = Number(rules?.xpPerCheck) || DEFAULT_RULES.xpPerCheck;
    const xpBelow = Number(rules?.xpBelowMin) || DEFAULT_RULES.xpBelowMin;
    return checkCount < minChecks ? checkCount * xpBelow : checkCount * xpNormal;
  }

  function handleIncrementItem(sectionId, itemId) {
    const today = getTodayKey();
    let justCompleted = false;
    let xpDelta = 0;
    let afterChecks = 0;

    updateTrackerState((prev) => {
      const beforeChecks = getChecksForDate(prev.sections, today);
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

      afterChecks = getChecksForDate(nextSections, today);
      xpDelta = calcDailyXp(afterChecks) - calcDailyXp(beforeChecks);

      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: recomputeTotalXp(nextSections, prev.rules || DEFAULT_RULES, prev.profile?.startDate),
        },
        sections: nextSections,
      };
    });

    const minChecks = getMinChecksForDate(state?.rules || DEFAULT_RULES, today);
    if (justCompleted) fireConfetti();
    if (afterChecks < minChecks) {
      showToast(`+${xpDelta} XP (${afterChecks}/${minChecks} checks today)`);
    } else {
      showToast(`+${xpDelta} XP (${afterChecks} checks today)`);
    }
  }

  function handleDecrementItem(sectionId, itemId) {
    const today = getTodayKey();
    updateTrackerState((prev) => {
      const beforeChecks = getChecksForDate(prev.sections, today);
      const nextSections = prev.sections.map((sec) => {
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
      });
      const afterChecks = getChecksForDate(nextSections, today);
      const xpDelta = calcDailyXp(afterChecks) - calcDailyXp(beforeChecks);
      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: recomputeTotalXp(nextSections, prev.rules || DEFAULT_RULES, prev.profile?.startDate),
        },
        sections: nextSections,
      };
    });
  }

  function handleToggleDate(sectionId, itemId, dateKey) {
    let xpDelta = 0;
    let afterChecks = 0;
    const isToday = dateKey === getTodayKey();

    updateTrackerState((prev) => {
      const beforeChecks = getChecksForDate(prev.sections, dateKey);
      const nextSections = prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((it) => {
            if (it.id !== itemId) return it;
            const current = it.completedDates?.[dateKey] || 0;
            return {
              ...it,
              completedDates: {
                ...it.completedDates,
                [dateKey]: current > 0 ? 0 : 1,
              },
            };
          }),
        };
      });
      afterChecks = getChecksForDate(nextSections, dateKey);
      xpDelta =
        calcDailyXp(afterChecks, prev.rules || DEFAULT_RULES, dateKey) -
        calcDailyXp(beforeChecks, prev.rules || DEFAULT_RULES, dateKey);
      return {
        ...prev,
        profile: {
          ...prev.profile,
          xp: recomputeTotalXp(nextSections, prev.rules || DEFAULT_RULES, prev.profile?.startDate),
        },
        sections: nextSections,
      };
    });

    if (isToday) {
      const minChecks = getMinChecksForDate(state?.rules || DEFAULT_RULES, today);
      if (xpDelta !== 0) {
        const sign = xpDelta > 0 ? '+' : '';
        showToast(
          afterChecks < minChecks
            ? `${sign}${xpDelta} XP (${afterChecks}/${minChecks} checks today)`
            : `${sign}${xpDelta} XP (${afterChecks} checks today)`
        );
      }
    }
  }

  function handleUpdateItem(sectionId, itemId, patch) {
    updateTrackerState((prev) => ({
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
    showToast('Updated');
  }

  function handleDeleteItem(sectionId, itemId) {
    updateTrackerState((prev) => ({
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
    showToast('Removed');
  }

  function handleToggleSubItem(sectionId, itemId, subId) {
    updateTrackerState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => {
        if (sec.id !== sectionId) return sec;
        return {
          ...sec,
          items: sec.items.map((it) => {
            if (it.id !== itemId) return it;
            return {
              ...it,
              subItems: (it.subItems || []).map((sub) =>
                sub.id !== subId ? sub : { ...sub, done: !sub.done }
              ),
            };
          }),
        };
      }),
    }));
  }

  function handleAddSubItem(sectionId, itemId, title) {
    updateTrackerState((prev) => ({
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
    updateTrackerState((prev) => ({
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
    updateTrackerState((prev) => ({
      ...prev,
      sections: [...prev.sections, newSec],
    }));
    setActiveView(newSec.id);
    showToast(`Added "${newSec.name}"`);
  }

  function handleDeleteSection(sectionId) {
    const target = state.sections.find((s) => s.id === sectionId);
    if (!target) return;
    if (!window.confirm(`Remove "${target.name}" section?`)) return;

    updateTrackerState((prev) => ({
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
    updateTrackerState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== activeSection.id
          ? sec
          : { ...sec, items: [...(sec.items || []), newItem] }
      ),
    }));
    showToast(`Added "${newItem.title}"`);
  }

  function handleSaveProfileUrl(sectionId, url) {
    updateTrackerState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId ? sec : { ...sec, profileUrl: url }
      ),
    }));
  }

  function handleSyncComplete(sectionId, stats, { quiet = false } = {}) {
    updateTrackerState((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id !== sectionId
          ? sec
          : {
              ...sec,
              syncedStats: stats,
              lastSyncedAt: new Date().toISOString(),
            }
      ),
    }));
    if (!quiet) showToast('Profile stats synced!');
  }

  function handleSaveSettings({ hunterName, geminiApiKey, rules }) {
    updateTrackerState((prev) => {
      const nextRules = rules || prev.rules || DEFAULT_RULES;
      return {
        ...prev,
        profile: {
          ...prev.profile,
          hunterName: hunterName || 'Hemanth',
          xp: recomputeTotalXp(prev.sections, nextRules, prev.profile?.startDate),
        },
        settings: { ...prev.settings, geminiApiKey },
        rules: nextRules,
      };
    });
    showToast('Settings saved');
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mai-tracker-backup-${getTodayKey()}.json`;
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
    try {
      const res = await fetch(apiUrl('/api/reset'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ expectedVersion: serverVersionRef.current }),
      });
      if (res.status === 401) {
        handleSessionExpired('Session expired. Please sign in again.');
        return;
      }
      if (res.status === 409) {
        showToast('Reset blocked: server data changed on another device.');
        return;
      }
      if (!res.ok) {
        showToast('Reset failed — storage temporarily unavailable.');
        return;
      }
      const data = await res.json();
      if (typeof data?.version === 'number') {
        serverVersionRef.current = data.version;
      }
      const fresh = data?.state || data;
      dirtyRef.current = false;
      saveCoordinatorRef.current.markClean(fresh);
      localStorage.removeItem(UNSAVED_FLAG_KEY);
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(fresh));
      setState(fresh);
      setActiveView('dashboard');
      setSettingsOpen(false);
      showToast('Reset to defaults');
    } catch {
      showToast('Reset failed — network error.');
    }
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
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
        loggingOut={loggingOut}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0d1117]/95 px-3 py-2.5 backdrop-blur-md lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="rounded-lg border border-slate-800 p-2 text-slate-300"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-[#141923] p-0.5 text-xs">
            <button
              onClick={() => setActiveView('dashboard')}
              className={`rounded-lg px-2.5 py-1 font-medium ${
                activeView === 'dashboard' ? 'bg-sky-600 text-white' : 'text-slate-400'
              }`}
            >
              Board
            </button>
            <button
              onClick={() => setActiveView('checkin')}
              className={`rounded-lg px-2.5 py-1 font-medium ${
                activeView === 'checkin' ? 'bg-sky-600 text-white' : 'text-slate-400'
              }`}
            >
              Monthly
            </button>
          </div>
          <button
            onClick={() => setAddSectionOpen(true)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-sky-300"
          >
            + Add
          </button>
        </header>

        <div className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-6">
          {unsavedConflict && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
              <span>
                <strong>Unsaved Local Changes Preserved:</strong> Your session expired before syncing. Keep your local edits or load the cloud version?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dirtyRef.current = true;
                    saveCoordinatorRef.current.markDirty(state);
                    setUnsavedConflict(null);
                    setState((prev) => ({ ...prev }));
                  }}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Save Local to Cloud
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const srvState = unsavedConflict.serverState;
                    dirtyRef.current = false;
                    saveCoordinatorRef.current.markClean(srvState);
                    setSaveError('');
                    setSaveRetrying(false);
                    localStorage.removeItem(UNSAVED_FLAG_KEY);
                    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(srvState));
                    setUnsavedConflict(null);
                    setState(srvState);
                  }}
                  className="rounded-lg border border-slate-600 bg-[#0d1117] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white"
                >
                  Load Cloud Version
                </button>
              </div>
            </div>
          )}
          {saveError && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-100">
              <span>
                <strong>Sync Status:</strong> {saveError}
              </span>
              <button
                type="button"
                disabled={saveRetrying}
                onClick={() => saveCoordinatorRef.current?.flush({ manual: true })}
                className="rounded-lg border border-rose-400/50 bg-[#0d1117] px-3 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/20 disabled:opacity-50"
              >
                {saveRetrying ? 'Retrying...' : 'Retry Save'}
              </button>
            </div>
          )}
          {persistenceWarning && (
            <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              <strong>Storage Notice:</strong> {persistenceWarning}
            </div>
          )}
          {activeView === 'dashboard' && (
            <DashboardView
              state={state}
              onSelectSection={(id) => setActiveView(id)}
              onIncrementItem={handleIncrementItem}
              onOpenReminders={() => setActiveView('reminders')}
              onSyncAll={() => syncAllProfiles({ silent: false })}
              syncingAll={syncingAll}
            />
          )}

          {activeView === 'checkin' && (
            <CheckInView
              state={state}
              onIncrementItem={handleIncrementItem}
              onDecrementItem={handleDecrementItem}
              onToggleDate={handleToggleDate}
              onToggleSubItem={handleToggleSubItem}
              onSelectSection={(id) => setActiveView(id)}
              onReorderColumns={(nextOrder) =>
                updateTrackerState((prev) => ({
                  ...prev,
                  checkInColumnOrder: nextOrder,
                }))
              }
            />
          )}

          {activeView === 'reminders' && (
            <RemindersView
              state={state}
              authToken={authToken}
              onUpdateProfile={(patch) =>
                updateTrackerState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, ...patch },
                }))
              }
            />
          )}

          {activeSection && (
            <div className="space-y-4">
              {/* Compact Section Header */}
              <div className="clean-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                      (COLOR_THEMES[activeSection.color] || COLOR_THEMES.sky).badge
                    }`}
                  >
                    <SectionIcon name={activeSection.icon} className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-anime text-xl font-bold text-white">
                      {activeSection.name}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {activeSection.description || 'Manage things, sub-things & targets'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setAddQuestOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-500"
                >
                  <Plus className="h-4 w-4" />
                  Add Thing
                </button>
              </div>

              <ProfileSyncPanel
                section={activeSection}
                authToken={authToken}
                onSaveProfileUrl={handleSaveProfileUrl}
                onSyncComplete={handleSyncComplete}
              />

              {/* Schedule Filter */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setFreqFilter('all')}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                    freqFilter === 'all'
                      ? 'bg-sky-600 text-white'
                      : 'border border-slate-800 bg-[#141923] text-slate-400 hover:text-white'
                  }`}
                >
                  All ({activeSection.items?.length || 0})
                </button>
                {FREQUENCY_OPTIONS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFreqFilter(f.value)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                      freqFilter === f.value
                        ? 'bg-sky-600 text-white'
                        : 'border border-slate-800 bg-[#141923] text-slate-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Clean Single-Column Quest List */}
              {filteredItems.length === 0 ? (
                <div className="clean-panel rounded-2xl p-8 text-center">
                  <p className="text-sm text-slate-400">
                    No items here yet. Click <strong className="text-sky-400">Add Thing</strong> to create one.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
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

      <ProfileModal
        open={profileOpen}
        state={state}
        persistenceMode={persistenceMode}
        onClose={() => setProfileOpen(false)}
      />

      <MaiSenseiDrawer
        open={maiOpen}
        onOpenChange={setMaiOpen}
        state={state}
        authToken={authToken}
        onUpdateMaiChat={(nextMaiChat) =>
          updateTrackerState((prev) => ({
            ...prev,
            maiChat: nextMaiChat,
          }))
        }
      />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-700 bg-[#141923] px-4 py-2 font-anime text-xs font-bold text-sky-300 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
