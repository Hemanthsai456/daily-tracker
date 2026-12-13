export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey() {
  return formatDateKey(new Date());
}

export function getCurrentWeekKeys() {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday);

  const keys = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    keys.push(formatDateKey(d));
  }
  return keys;
}

export function getLast7Days() {
  const keys = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    keys.push({
      key: formatDateKey(d),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return keys;
}

export const FREQUENCY_OPTIONS = [
  { value: 'daily', label: 'Daily', badge: 'DAILY', defaultTarget: 1 },
  { value: 'two_per_week', label: '2 Days / Week', badge: '2x / WK', defaultTarget: 2 },
  { value: 'weekly', label: 'Weekly', badge: 'WEEKLY', defaultTarget: 3 },
  { value: 'custom_days', label: 'Custom Days / Week', badge: 'CUSTOM', defaultTarget: 4 },
  { value: 'flexible', label: 'When Time / Revision', badge: 'FLEX', defaultTarget: 1 },
];

export function getFrequencyMeta(freq) {
  return FREQUENCY_OPTIONS.find((f) => f.value === freq) || FREQUENCY_OPTIONS[0];
}

export function getItemProgress(item) {
  const todayKey = getTodayKey();
  const completedDates = item.completedDates || {};
  const todayCount = completedDates[todayKey] || 0;
  const target = Math.max(1, Number(item.target) || 1);

  if (item.frequency === 'daily') {
    const pct = Math.min(100, Math.round((todayCount / target) * 100));
    return {
      current: todayCount,
      target,
      pct,
      isComplete: todayCount >= target,
      periodLabel: 'today',
    };
  }

  const weekKeys = getCurrentWeekKeys();
  const weekCount = weekKeys.reduce((sum, k) => sum + (completedDates[k] || 0), 0);
  const pct = Math.min(100, Math.round((weekCount / target) * 100));
  return {
    current: weekCount,
    target,
    pct,
    isComplete: weekCount >= target,
    periodLabel: 'this week',
  };
}

export function calculateStreak(completedDates = {}) {
  let streak = 0;
  const cursor = new Date();
  const todayKey = formatDateKey(cursor);
  if (!completedDates[todayKey]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = formatDateKey(cursor);
    if ((completedDates[key] || 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function getRankInfo(xp = 0) {
  const level = Math.floor(xp / 100) + 1;
  const xpInLevel = xp % 100;
  let rank = 'E-Rank';
  let title = 'Novice Hunter';
  let color = 'text-slate-300 border-slate-500/40 bg-slate-500/10';

  if (level >= 40) {
    rank = 'S-Rank';
    title = 'Shadow Monarch';
    color = 'text-fuchsia-300 border-fuchsia-500/50 bg-fuchsia-500/15';
  } else if (level >= 25) {
    rank = 'A-Rank';
    title = 'System Ace';
    color = 'text-amber-300 border-amber-500/50 bg-amber-500/15';
  } else if (level >= 15) {
    rank = 'B-Rank';
    title = 'Cyber Vanguard';
    color = 'text-cyan-300 border-cyan-500/50 bg-cyan-500/15';
  } else if (level >= 10) {
    rank = 'C-Rank';
    title = 'Code Striker';
    color = 'text-emerald-300 border-emerald-500/50 bg-emerald-500/15';
  } else if (level >= 5) {
    rank = 'D-Rank';
    title = 'Rising Apprentice';
    color = 'text-sky-300 border-sky-500/50 bg-sky-500/15';
  }

  return { level, xpInLevel, rank, title, color };
}

export function buildSmartSuggestions(sections = []) {
  const suggestions = [];
  const todayKey = getTodayKey();

  for (const sec of sections) {
    for (const item of sec.items || []) {
      const prog = getItemProgress(item);
      if (item.frequency === 'daily' && !prog.isComplete) {
        suggestions.push({
          priority: 'high',
          sectionId: sec.id,
          sectionName: sec.name,
          itemId: item.id,
          title: item.title,
          reason: `Daily quest due today (${prog.current}/${prog.target} ${item.unit || ''})`,
        });
      } else if (
        (item.frequency === 'two_per_week' || item.frequency === 'weekly' || item.frequency === 'custom_days') &&
        !prog.isComplete &&
        !(item.completedDates?.[todayKey] > 0)
      ) {
        suggestions.push({
          priority: 'medium',
          sectionId: sec.id,
          sectionName: sec.name,
          itemId: item.id,
          title: item.title,
          reason: `Behind weekly target (${prog.current}/${prog.target} ${item.unit || ''})`,
        });
      }
    }
  }

  return suggestions.slice(0, 6);
}

export const COLOR_THEMES = {
  amber: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    bar: 'from-amber-500 to-orange-400',
    ring: 'border-amber-500/40',
    text: 'text-amber-300',
  },
  violet: {
    badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    bar: 'from-violet-500 to-fuchsia-400',
    ring: 'border-violet-500/40',
    text: 'text-violet-300',
  },
  orange: {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    bar: 'from-orange-500 to-amber-400',
    ring: 'border-orange-500/40',
    text: 'text-orange-300',
  },
  emerald: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    bar: 'from-emerald-500 to-teal-400',
    ring: 'border-emerald-500/40',
    text: 'text-emerald-300',
  },
  green: {
    badge: 'bg-green-500/15 text-green-300 border-green-500/30',
    bar: 'from-green-500 to-emerald-400',
    ring: 'border-green-500/40',
    text: 'text-green-300',
  },
  cyan: {
    badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    bar: 'from-cyan-500 to-sky-400',
    ring: 'border-cyan-500/40',
    text: 'text-cyan-300',
  },
  pink: {
    badge: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    bar: 'from-pink-500 to-rose-400',
    ring: 'border-pink-500/40',
    text: 'text-pink-300',
  },
  indigo: {
    badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    bar: 'from-indigo-500 to-blue-400',
    ring: 'border-indigo-500/40',
    text: 'text-indigo-300',
  },
  sky: {
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    bar: 'from-sky-500 to-cyan-400',
    ring: 'border-sky-500/40',
    text: 'text-sky-300',
  },
  yellow: {
    badge: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30',
    bar: 'from-yellow-500 to-amber-400',
    ring: 'border-yellow-500/40',
    text: 'text-yellow-300',
  },
  fuchsia: {
    badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    bar: 'from-fuchsia-500 to-pink-400',
    ring: 'border-fuchsia-500/40',
    text: 'text-fuchsia-300',
  },
};
