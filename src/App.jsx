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
import LevelUpOverlay from './components/LevelUpOverlay';
import RankUpOverlay from './components/RankUpOverlay';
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
  applyDecrementItem,
  applyIncrementItem,
  applyToggleDate,
  archiveQuestItem,
  evaluateReminderDue,
  getMaiSenseiStatus,
  getMinChecksForDate,
  getRankInfo,
  getTodayKey,
  normalizeState,
  recomputeTotalXp,
  restoreQuestItem,
} from './utils/trackerHelpers';
import { createSaveCoordinator } from './utils/saveCoordinator';
import {
  resolveKeepLocalVersion,
  resolveLoadCloudVersion,
} from './utils/syncEngine';

const LOCAL_CACHE_KEY = 'mai_tracker_state_v1';
const UNSAVED_FLAG_KEY = 'mai_tracker_unsaved_v1';
const LAST_REMINDED_DATE_KEY = 'mai_tracker_last_reminded_date_v1';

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
  const [resolvingConflict, setResolvingConflict] = useState(false);
  const [ephemeralGeminiKey, setEphemeralGeminiKey] = useState('');
  const [serverGeminiConfigured, setServerGeminiConfigured] = useState(false);
  const [offlineLoadError, setOfflineLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [levelUpEvent, setLevelUpEvent] = useState(null);
  const [rankUpEvent, setRankUpEvent] = useState(null);

  const lastNotifiedDateRef = useRef('');
  const dirtyRef = useRef(false);
  const autoSyncedRef = useRef(false);
  const authTokenRef = useRef(authToken);
  authTokenRef.current = authToken;
  const stateRef = useRef(state);
  stateRef.current = state;
  const unsavedConflictRef = useRef(unsavedConflict);
  unsavedConflictRef.current = unsavedConflict;
  const serverVersionRef = useRef(null);
  const getSeqRef = useRef(0);
  const refreshInFlightRef = useRef(false);
  const lastRefreshAtRef = useRef(0);
  const saveCoordinatorRef = useRef(null);

  if (!saveCoordinatorRef.current) {
    saveCoordinatorRef.current = createSaveCoordinator({
      canSave: () => serverVersionRef.current !== null,
      saveFn: async (payload) => {
        if (serverVersionRef.current === null) {
          throw new Error('Waiting for initial server version');
        }
        const res = await fetch(apiUrl('/api/state'), {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authTokenRef.current}`,
          },
          body: JSON.stringify({
            state: normalizeState(payload),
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
      onConflict: (result) => {
        const srvVer =
          typeof result?.data?.currentVersion === 'number'
            ? result.data.currentVersion
            : serverVersionRef.current ?? 1;
        serverVersionRef.current = srvVer;
        const srvState = result?.data?.serverState
          ? normalizeState(result.data.serverState)
          : null;
        dirtyRef.current = true;
        localStorage.setItem(UNSAVED_FLAG_KEY, '1');
        setSaveRetrying(false);
        setUnsavedConflict({
          serverState: srvState,
          serverVersion: srvVer,
          updatedAt: result?.data?.updatedAt || null,
          reason: 'version_conflict',
        });
        setSaveError(
          `Version conflict (cloud is at v${srvVer}). Choose how to resolve below — your local changes are preserved.`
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

    async function loadFromServer({ isBackground = false } = {}) {
      if (refreshInFlightRef.current) return;
      if (isBackground && Date.now() - lastRefreshAtRef.current < 1500) return;

      refreshInFlightRef.current = true;
      lastRefreshAtRef.current = Date.now();
      const reqSeq = ++getSeqRef.current;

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
        if (cancelled || reqSeq !== getSeqRef.current) return;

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
        if (cancelled || reqSeq !== getSeqRef.current) return;
        setOfflineLoadError('');

        const serverVersion = typeof envelope?.version === 'number' ? envelope.version : 1;
        const raw = envelope && envelope.state && typeof envelope.version === 'number' ? envelope.state : envelope;
        const normalized = normalizeState(raw);

        if (healthRes && healthRes.ok) {
          const h = await healthRes.json();
          setPersistenceMode(h.persistenceMode || '');
          setServerGeminiConfigured(Boolean(h.geminiConfigured));
          if (h.isServerless && (h.persistenceMode === 'ephemeral-tmp' || h.persistenceMode === 'unavailable')) {
            setPersistenceWarning(
              h.persistenceError || 'Durable cloud storage is currently unavailable.'
            );
          } else {
            setPersistenceWarning('');
          }
        }

        // If local state is currently dirty, NEVER overwrite it — detect conflicts even on initial startup
        if (dirtyRef.current) {
          if (serverVersionRef.current === null) {
            serverVersionRef.current = serverVersion;
            if (JSON.stringify(stateRef.current) === JSON.stringify(normalized)) {
              dirtyRef.current = false;
              saveCoordinatorRef.current.markClean(normalized);
              localStorage.removeItem(UNSAVED_FLAG_KEY);
              setUnsavedConflict(null);
              setSaveError('');
              setState(normalized);
              localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
            } else if (!hasUserData(normalized)) {
              saveCoordinatorRef.current.flush({ manual: true });
            } else {
              setUnsavedConflict({
                serverState: normalized,
                serverVersion,
                updatedAt: envelope?.updatedAt || null,
                reason: 'unsaved_local',
              });
              setSaveError(
                `Unsaved local changes differ from cloud (v${serverVersion}). Choose how to resolve below.`
              );
            }
          } else if (
            serverVersion !== serverVersionRef.current &&
            JSON.stringify(stateRef.current) !== JSON.stringify(normalized)
          ) {
            serverVersionRef.current = serverVersion;
            setUnsavedConflict({
              serverState: normalized,
              serverVersion,
              updatedAt: envelope?.updatedAt || null,
              reason: 'remote_changed_while_dirty',
            });
            setSaveError(
              `Cloud data updated (v${serverVersion}) while you have unsaved edits. Choose how to resolve below.`
            );
          }
          return;
        }

        serverVersionRef.current = serverVersion;
        const cachedRaw = localStorage.getItem(LOCAL_CACHE_KEY);
        const cached = cachedRaw ? normalizeState(JSON.parse(cachedRaw)) : null;
        const hasUnsavedLocal = localStorage.getItem(UNSAVED_FLAG_KEY) === '1';

        if (!cancelled && reqSeq === getSeqRef.current) {
          if (hasUnsavedLocal && cached && Array.isArray(cached.sections)) {
            if (JSON.stringify(cached) === JSON.stringify(normalized)) {
              dirtyRef.current = false;
              saveCoordinatorRef.current.markClean(normalized);
              localStorage.removeItem(UNSAVED_FLAG_KEY);
              setUnsavedConflict(null);
              setState(normalized);
              localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(normalized));
            } else if (!hasUserData(normalized)) {
              dirtyRef.current = true;
              saveCoordinatorRef.current.markDirty(cached);
              setUnsavedConflict(null);
              setState(cached);
            } else {
              // Preserve unsaved local changes without silently overwriting either side
              dirtyRef.current = false;
              saveCoordinatorRef.current.markClean(cached);
              setUnsavedConflict({
                serverState: normalized,
                serverVersion,
                updatedAt: envelope?.updatedAt || null,
                reason: 'unsaved_local',
              });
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
        if (!cancelled && !stateRef.current) {
          const cachedRaw = localStorage.getItem(LOCAL_CACHE_KEY);
          if (cachedRaw) {
            const restored = normalizeState(JSON.parse(cachedRaw));
            const hasUnsaved = localStorage.getItem(UNSAVED_FLAG_KEY) === '1';
            if (hasUnsaved) {
              dirtyRef.current = true;
              saveCoordinatorRef.current.markDirty(restored);
              setSaveError(
                'Cloud storage unreachable — your unsaved edits are preserved locally and pending sync.'
              );
            }
            setState(restored);
            setOfflineLoadError('');
          } else {
            setOfflineLoadError(
              'Unable to reach the server and no local cache is available. Check your connection and retry.'
            );
          }
        }
      } finally {
        refreshInFlightRef.current = false;
      }
    }

    loadFromServer({ isBackground: false });
    const onFocus = () => {
      loadFromServer({ isBackground: true });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadFromServer({ isBackground: true });
      }
    };
    const onOnline = () => {
      if (serverVersionRef.current === null) {
        loadFromServer({ isBackground: false });
      } else if (dirtyRef.current && !unsavedConflictRef.current) {
        saveCoordinatorRef.current?.flush({ manual: true });
      } else {
        loadFromServer({ isBackground: true });
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
    };
  }, [authToken, reloadTick]);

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

  // Reminder ticker (runs on interval + tab visibility/focus, deduplicated across refreshes)
  useEffect(() => {
    if (!authToken) return;
    const checkReminder = () => {
      const current = stateRef.current;
      if (!current || typeof Notification === 'undefined') return;
      const lastStored =
        lastNotifiedDateRef.current || localStorage.getItem(LAST_REMINDED_DATE_KEY) || '';
      const res = evaluateReminderDue({
        state: current,
        now: new Date(),
        lastNotifiedDate: lastStored,
        permission: Notification.permission,
      });
      if (res.due) {
        lastNotifiedDateRef.current = res.todayKey;
        localStorage.setItem(LAST_REMINDED_DATE_KEY, res.todayKey);
        new Notification(`Mai Sensei (${res.mai.headline})`, {
          body: res.mai.message,
        });
      }
    };

    checkReminder();
    const id = setInterval(checkReminder, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkReminder();
    };
    window.addEventListener('focus', checkReminder);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', checkReminder);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authToken]);

  async function syncAllProfiles({ silent = false, onlyIds = null } = {}) {
    const current = stateRef.current;
    const token = authTokenRef.current;
    if (!current || !token || syncingAll) return;
    const toSync = (current.sections || []).filter(
      (s) => Boolean(s.profileUrl) && (!onlyIds || onlyIds.includes(s.id))
    );
    if (toSync.length === 0) {
      if (!silent) showToast('No profile URLs linked yet');
      return;
    }
    setSyncingAll(true);
    let okCount = 0;
    const todayKey = getTodayKey();
    const tzOffsetMinutes = new Date().getTimezoneOffset();
    try {
      await Promise.allSettled(
        toSync.map(async (sec) => {
          const res = await fetch(apiUrl('/api/inspect-profile'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              platform: sec.platform || 'custom',
              profileUrl: sec.profileUrl,
              todayKey,
              tzOffsetMinutes,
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

  // Automatic background sync on load, URL changes, and every 15 minutes
  const profileUrlsKey = (state?.sections || [])
    .map((s) => `${s.id}:${s.profileUrl || ''}`)
    .join('|');
  const prevProfileUrlsRef = useRef('');

  useEffect(() => {
    if (!state || !authToken) return;
    const fifteenMinAgo = Date.now() - 15 * 60 * 1000;
    if (!autoSyncedRef.current) {
      autoSyncedRef.current = true;
      prevProfileUrlsRef.current = profileUrlsKey;
      const hasStale = (state.sections || []).some(
        (s) =>
          s.profileUrl &&
          (!s.lastSyncedAt || new Date(s.lastSyncedAt).getTime() < fifteenMinAgo)
      );
      if (hasStale) syncAllProfiles({ silent: true });
    } else if (profileUrlsKey !== prevProfileUrlsRef.current) {
      const prevMap = new Map(
        prevProfileUrlsRef.current
          .split('|')
          .filter(Boolean)
          .map((pair) => {
            const idx = pair.indexOf(':');
            return [pair.slice(0, idx), pair.slice(idx + 1)];
          })
      );
      prevProfileUrlsRef.current = profileUrlsKey;
      const changedIds = (state.sections || [])
        .filter((s) => s.profileUrl && prevMap.get(s.id) !== s.profileUrl)
        .map((s) => s.id);
      if (changedIds.length > 0) {
        syncAllProfiles({ silent: true, onlyIds: changedIds });
      }
    }
    const timer = setInterval(() => {
      syncAllProfiles({ silent: true });
    }, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [profileUrlsKey, authToken]);

  if (!authToken) {
    return <LoginView onLoginSuccess={handleLoginSuccess} notice={sessionNotice} />;
  }

  if (!state) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0d1117] px-4 text-center text-slate-300">
        {offlineLoadError ? (
          <>
            <p className="max-w-md text-xs text-rose-300">{offlineLoadError}</p>
            <button
              type="button"
              onClick={() => {
                setOfflineLoadError('');
                setReloadTick((t) => t + 1);
              }}
              className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-4 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
            >
              Retry Connection
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3 font-anime text-base">
            <Sparkles className="h-5 w-5 animate-spin text-sky-400" />
            Loading Mai Tracker...
          </div>
        )}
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

  function maybeTriggerLevelUp(prevState, nextState) {
    const beforeRank = getRankInfo(prevState?.profile?.xp || 0);
    const afterRank = getRankInfo(nextState?.profile?.xp || 0);
    if (afterRank.totalXp > beforeRank.totalXp && afterRank.rank !== beforeRank.rank) {
      setRankUpEvent({
        oldRank: beforeRank.rank,
        newRank: afterRank.rank,
        newTitle: afterRank.title,
        oldLevel: beforeRank.level,
        newLevel: afterRank.level,
        totalXp: afterRank.totalXp,
      });
      return;
    }
    if (afterRank.level > beforeRank.level) {
      setLevelUpEvent({
        oldLevel: beforeRank.level,
        newLevel: afterRank.level,
        rank: afterRank.rank,
        title: afterRank.title,
        totalXp: afterRank.totalXp,
      });
    }
  }

  function handleIncrementItem(sectionId, itemId) {
    const current = stateRef.current;
    if (!current) return;
    const today = getTodayKey();
    const { nextState, xpDelta, afterChecks, justCompleted, minChecks } = applyIncrementItem(
      current,
      sectionId,
      itemId,
      today
    );
    updateTrackerState(() => nextState);
    maybeTriggerLevelUp(current, nextState);
    if (justCompleted) fireConfetti();
    const sign = xpDelta > 0 ? '+' : '';
    showToast(
      afterChecks < minChecks
        ? `${sign}${xpDelta} XP (${afterChecks}/${minChecks} checks today)`
        : `${sign}${xpDelta} XP (${afterChecks} checks today)`
    );
  }

  function handleDecrementItem(sectionId, itemId) {
    const current = stateRef.current;
    if (!current) return;
    const today = getTodayKey();
    const { nextState, xpDelta, afterChecks, minChecks } = applyDecrementItem(
      current,
      sectionId,
      itemId,
      today
    );
    updateTrackerState(() => nextState);
    if (xpDelta !== 0) {
      const sign = xpDelta > 0 ? '+' : '';
      showToast(
        afterChecks < minChecks
          ? `${sign}${xpDelta} XP (${afterChecks}/${minChecks} checks today)`
          : `${sign}${xpDelta} XP (${afterChecks} checks today)`
      );
    }
  }

  function handleToggleDate(sectionId, itemId, dateKey) {
    const current = stateRef.current;
    if (!current) return;
    const today = getTodayKey();
    const { nextState, xpDelta, afterChecks, minChecks, isToday } = applyToggleDate(
      current,
      sectionId,
      itemId,
      dateKey,
      today
    );
    updateTrackerState(() => nextState);
    if (xpDelta > 0) maybeTriggerLevelUp(current, nextState);
    if (isToday && xpDelta !== 0) {
      const sign = xpDelta > 0 ? '+' : '';
      showToast(
        afterChecks < minChecks
          ? `${sign}${xpDelta} XP (${afterChecks}/${minChecks} checks today)`
          : `${sign}${xpDelta} XP (${afterChecks} checks today)`
      );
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
    updateTrackerState((prev) => archiveQuestItem(prev, sectionId, itemId));
    showToast('Quest archived (history & XP preserved)');
  }

  function handleRestoreItem(sectionId, itemId) {
    updateTrackerState((prev) => restoreQuestItem(prev, sectionId, itemId));
    showToast('Quest restored');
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
    setEphemeralGeminiKey(String(geminiApiKey || '').trim());
    updateTrackerState((prev) => {
      const nextRules = rules || prev.rules || DEFAULT_RULES;
      const { geminiApiKey: _omit, ...safeSettings } = prev.settings || {};
      return {
        ...prev,
        profile: {
          ...prev.profile,
          hunterName: hunterName || 'Hemanth',
          xp: recomputeTotalXp(prev.sections, nextRules, prev.profile?.startDate),
        },
        settings: safeSettings,
        rules: nextRules,
      };
    });
    showToast('Settings saved');
  }

  function handleExportJson() {
    const sanitized = normalizeState(state);
    const blob = new Blob([JSON.stringify(sanitized, null, 2)], {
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
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !Array.isArray(parsed.sections) ||
          parsed.sections.some((s) => !s || typeof s !== 'object' || !s.id || !Array.isArray(s.items))
        ) {
          throw new Error('Invalid backup structure');
        }
        const sanitized = normalizeState(parsed);
        dirtyRef.current = true;
        localStorage.setItem(UNSAVED_FLAG_KEY, '1');
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(sanitized));
        saveCoordinatorRef.current.markDirty(sanitized);
        setUnsavedConflict(null);
        setState(sanitized);

        if (serverVersionRef.current !== null && authTokenRef.current) {
          const saved = await saveCoordinatorRef.current.flush({ manual: true });
          if (saved) {
            showToast('Backup imported and saved to cloud!');
          } else {
            showToast('Backup imported locally — pending cloud sync.');
          }
        } else {
          showToast('Backup imported locally — pending cloud sync.');
        }
      } catch {
        showToast('Invalid JSON backup file — current state preserved.');
      } finally {
        e.target.value = '';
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
        (it) => !it.archived && (freqFilter === 'all' || it.frequency === freqFilter)
      )
    : [];
  const archivedSectionItems = activeSection
    ? (activeSection.items || []).filter((it) => Boolean(it.archived))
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
                <strong>
                  {unsavedConflict.reason === 'version_conflict' || unsavedConflict.reason === 'remote_changed_while_dirty'
                    ? `Sync Conflict (Cloud v${unsavedConflict.serverVersion ?? '?'}):`
                    : 'Unsaved Local Changes Preserved:'}
                </strong>{' '}
                Your local state differs from the cloud version. Both versions are preserved until you choose.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={resolvingConflict}
                  onClick={async () => {
                    if (resolvingConflict) return;
                    const srvVer = unsavedConflict.serverVersion ?? serverVersionRef.current ?? 1;
                    const okConfirm = window.confirm(
                      `Keep this device's version? This will back up the cloud state (v${srvVer}) locally and replace the cloud version.`
                    );
                    if (!okConfirm) return;
                    setResolvingConflict(true);
                    try {
                      const outcome = await resolveKeepLocalVersion({
                        storage: localStorage,
                        localState: state,
                        conflict: {
                          serverState: unsavedConflict.serverState,
                          serverVersion: srvVer,
                          updatedAt: unsavedConflict.updatedAt,
                        },
                        normalizeFn: normalizeState,
                        putStateFn: async (st, expVer) => {
                          const res = await fetch(apiUrl('/api/state'), {
                            method: 'PUT',
                            headers: {
                              'Content-Type': 'application/json',
                              Authorization: `Bearer ${authToken}`,
                            },
                            body: JSON.stringify({ state: st, expectedVersion: expVer }),
                          });
                          const data = await res.json().catch(() => ({}));
                          return { ok: res.ok, status: res.status, data };
                        },
                      });
                      if (outcome.status === 'backup_failed') {
                        showToast(`Cannot proceed: cloud backup failed (${outcome.error}).`);
                      } else if (outcome.status === 'unauthorized') {
                        handleSessionExpired('Session expired. Sign in again — your local changes are preserved.');
                      } else if (outcome.status === 'conflict') {
                        serverVersionRef.current = outcome.conflict.serverVersion;
                        setUnsavedConflict({ ...outcome.conflict, reason: 'version_conflict' });
                        setSaveError(`Another update arrived (v${outcome.conflict.serverVersion}). Please choose again.`);
                      } else if (outcome.status === 'error') {
                        setSaveError(outcome.error);
                      } else if (outcome.status === 'saved') {
                        serverVersionRef.current = outcome.version;
                        dirtyRef.current = false;
                        saveCoordinatorRef.current.markClean(state);
                        localStorage.removeItem(UNSAVED_FLAG_KEY);
                        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));
                        setUnsavedConflict(null);
                        setSaveError('');
                        showToast(`Saved device version to cloud (v${outcome.version})`);
                      }
                    } finally {
                      setResolvingConflict(false);
                    }
                  }}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {resolvingConflict ? 'Resolving...' : "Keep This Device's Version"}
                </button>
                <button
                  type="button"
                  disabled={resolvingConflict}
                  onClick={async () => {
                    if (resolvingConflict) return;
                    const srvVer = unsavedConflict.serverVersion ?? serverVersionRef.current ?? 1;
                    const okConfirm = window.confirm(
                      `Load the latest cloud version? Your local edits will be backed up locally before replacing.`
                    );
                    if (!okConfirm) return;
                    setResolvingConflict(true);
                    try {
                      const outcome = await resolveLoadCloudVersion({
                        storage: localStorage,
                        localState: state,
                        localVersion: serverVersionRef.current,
                        conflict: {
                          serverState: unsavedConflict.serverState,
                          serverVersion: srvVer,
                          updatedAt: unsavedConflict.updatedAt,
                        },
                        fetchLatestStateFn: async () => {
                          const res = await fetch(apiUrl('/api/state'), {
                            cache: 'no-store',
                            headers: { Authorization: `Bearer ${authToken}` },
                          });
                          const data = await res.json().catch(() => ({}));
                          return { ok: res.ok, status: res.status, data };
                        },
                        normalizeFn: normalizeState,
                      });
                      if (outcome.status === 'unauthorized') {
                        handleSessionExpired('Session expired. Sign in again — your local changes are preserved.');
                        return;
                      }
                      if (outcome.status === 'fetch_failed') {
                        showToast(`Cannot load cloud version: ${outcome.error}`);
                        return;
                      }
                      if (outcome.status === 'backup_failed') {
                        showToast(`Cannot proceed: local backup failed (${outcome.error}).`);
                        return;
                      }
                      serverVersionRef.current = outcome.version;
                      dirtyRef.current = false;
                      saveCoordinatorRef.current.markClean(outcome.state);
                      setSaveError('');
                      setSaveRetrying(false);
                      localStorage.removeItem(UNSAVED_FLAG_KEY);
                      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(outcome.state));
                      setUnsavedConflict(null);
                      setState(outcome.state);
                      showToast(`Loaded cloud version (v${outcome.version})`);
                    } finally {
                      setResolvingConflict(false);
                    }
                  }}
                  className="rounded-lg border border-slate-600 bg-[#0d1117] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-50"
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
              ephemeralGeminiKey={ephemeralGeminiKey}
              onUpdateMaiChat={(nextMaiChat) =>
                updateTrackerState((prev) => ({
                  ...prev,
                  maiChat: nextMaiChat,
                }))
              }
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
              {archivedSectionItems.length > 0 && (
                <div className="clean-panel rounded-2xl p-4">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Archived Quests ({archivedSectionItems.length})
                  </div>
                  <div className="space-y-1.5">
                    {archivedSectionItems.map((arch) => (
                      <div
                        key={arch.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0d1117] px-3 py-2 text-xs"
                      >
                        <span className="truncate text-slate-300">{arch.title}</span>
                        <button
                          type="button"
                          onClick={() => handleRestoreItem(activeSection.id, arch.id)}
                          className="shrink-0 rounded border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
                        >
                          Restore
                        </button>
                      </div>
                    ))}
                  </div>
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
        ephemeralGeminiKey={ephemeralGeminiKey}
        serverGeminiConfigured={serverGeminiConfigured}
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
        ephemeralGeminiKey={ephemeralGeminiKey}
        onUpdateMaiChat={(nextMaiChat) =>
          updateTrackerState((prev) => ({
            ...prev,
            maiChat: nextMaiChat,
          }))
        }
      />

      <RankUpOverlay event={rankUpEvent} onClose={() => setRankUpEvent(null)} />
      <LevelUpOverlay event={levelUpEvent} onClose={() => setLevelUpEvent(null)} />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-slate-700 bg-[#141923] px-4 py-2 font-anime text-xs font-bold text-sky-300 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
