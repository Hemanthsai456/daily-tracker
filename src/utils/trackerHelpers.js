export const TRACKER_BASELINE_DATE = '2026-12-14';

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey() {
  return formatDateKey(new Date());
}

export function isDateCounted(dateKey, { baseline = TRACKER_BASELINE_DATE, todayKey = getTodayKey() } = {}) {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  if (baseline && dateKey < baseline) return false;
  if (todayKey && dateKey > todayKey) return false;
  return true;
}

function diffDaysInclusive(startKey, endKey) {
  if (!startKey || !endKey || startKey > endKey) return 0;
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const [ey, em, ed] = endKey.split('-').map(Number);
  const utcStart = Date.UTC(sy, sm - 1, sd);
  const utcEnd = Date.UTC(ey, em - 1, ed);
  return Math.round((utcEnd - utcStart) / 86400000) + 1;
}

export function getMonthlyDateRange(
  year,
  monthIndex,
  { baseline = TRACKER_BASELINE_DATE, todayKey = getTodayKey() } = {}
) {
  const monthStart = formatDateKey(new Date(year, monthIndex, 1));
  const monthEnd = formatDateKey(new Date(year, monthIndex + 1, 0));
  const startDate = baseline && monthStart < baseline ? baseline : monthStart;
  const endDate = todayKey && monthEnd > todayKey ? todayKey : monthEnd;
  if (startDate > monthEnd || startDate > endDate) {
    return { startDate: null, endDate: null, totalDays: 0, monthStart, monthEnd };
  }
  return {
    startDate,
    endDate,
    totalDays: diffDaysInclusive(startDate, endDate),
    monthStart,
    monthEnd,
  };
}

export function getYearlyDateRange(
  year,
  { baseline = TRACKER_BASELINE_DATE, todayKey = getTodayKey() } = {}
) {
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const startDate = baseline && yearStart < baseline ? baseline : yearStart;
  const endDate = todayKey && yearEnd > todayKey ? todayKey : yearEnd;
  if (startDate > yearEnd || startDate > endDate) {
    return { startDate: null, endDate: null, totalDays: 0, yearStart, yearEnd };
  }
  return {
    startDate,
    endDate,
    totalDays: diffDaysInclusive(startDate, endDate),
    yearStart,
    yearEnd,
  };
}

function collectCompletedDateEntries(source) {
  if (!source) return [];
  if (Array.isArray(source)) {
    const entries = [];
    for (const sec of source) {
      for (const it of sec?.items || []) {
        entries.push(...Object.entries(it?.completedDates || {}));
      }
    }
    return entries;
  }
  if (source.completedDates && typeof source.completedDates === 'object') {
    return Object.entries(source.completedDates);
  }
  return Object.entries(source);
}

export function getMonthlyStats(source, year, monthIndex, options = {}) {
  const range = getMonthlyDateRange(year, monthIndex, options);
  if (!range.startDate || !range.endDate) {
    return { ...range, completedDays: 0, totalLogs: 0, pct: 0 };
  }
  const activeDates = new Set();
  let totalLogs = 0;
  for (const [dateKey, val] of collectCompletedDateEntries(source)) {
    const count = Number(val) || 0;
    if (count > 0 && dateKey >= range.startDate && dateKey <= range.endDate) {
      activeDates.add(dateKey);
      totalLogs += count;
    }
  }
  const completedDays = activeDates.size;
  const pct = range.totalDays > 0 ? Math.min(100, Math.round((completedDays / range.totalDays) * 100)) : 0;
  return { ...range, completedDays, totalLogs, pct };
}

export function getYearlyStats(source, year, options = {}) {
  const range = getYearlyDateRange(year, options);
  if (!range.startDate || !range.endDate) {
    return { ...range, completedDays: 0, totalLogs: 0, pct: 0 };
  }
  const activeDates = new Set();
  let totalLogs = 0;
  for (const [dateKey, val] of collectCompletedDateEntries(source)) {
    const count = Number(val) || 0;
    if (count > 0 && dateKey >= range.startDate && dateKey <= range.endDate) {
      activeDates.add(dateKey);
      totalLogs += count;
    }
  }
  const completedDays = activeDates.size;
  const pct = range.totalDays > 0 ? Math.min(100, Math.round((completedDays / range.totalDays) * 100)) : 0;
  return { ...range, completedDays, totalLogs, pct };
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

export function getMonthDays(year, monthIndex) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, monthIndex, d);
    days.push({
      key: formatDateKey(date),
      dayNum: String(d).padStart(2, '0'),
      weekday: date.toLocaleDateString('en-US', { weekday: 'short' }),
    });
  }
  return days;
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

export function normalizeState(data) {
  if (!data || !Array.isArray(data.sections)) return data;
  const sections = data.sections.map((sec) => {
    if (sec.id === 'sec-gfg') {
      const nextItems = (sec.items || []).map((it) => {
        if (it.id === 'item-gfg-60') {
          const updated = { ...it };
          if (updated.title.includes('60 Days') && !updated.title.includes('160')) {
            updated.title = '160 Days DSA Challenge';
            updated.notes = 'Stay locked in for 160 days';
            updated.subItems = (updated.subItems || []).map((s) =>
              s.title.includes('60-day')
                ? { ...s, title: 'Complete today’s 160-day challenge problem' }
                : s
            );
          }
          if (!updated.challengeUrl) {
            updated.challengeUrl =
              'https://www.geeksforgeeks.org/batch/gfg-160-problems?tab=Resources';
          }
          if (!updated.totalGoal) {
            updated.totalGoal = 160;
          }
          return updated;
        }
        return it;
      });
      return {
        ...sec,
        description: sec.description?.includes('60 Days')
          ? '160 Days DSA Challenge & POTD'
          : sec.description,
        items: nextItems,
      };
    }
    if (sec.id === 'sec-academic' && sec.name === 'Academic & AI/ML') {
      return {
        ...sec,
        name: 'AI / ML & GenAI',
        color: 'cyan',
        items: (sec.items || []).map((it) =>
          it.id === 'item-acad-main'
            ? {
                ...it,
                title: 'AI / ML & GenAI Stack',
                subItems: (it.subItems || []).filter((s) => s.id !== 'sub-ai-1'),
              }
            : it
        ),
      };
    }
    if (sec.id === 'sec-leetcode' && Array.isArray(sec.items)) {
      const nextItems = [];
      for (const it of sec.items) {
        if (it.id === 'item-lc-dsa-quest' && it.title.includes('&')) {
          nextItems.push(
            { ...it, title: 'DSA Quest', subItems: [] },
            {
              id: 'item-lc-sysdesign-quest',
              title: 'System Design Quest',
              frequency: 'weekly',
              target: 2,
              unit: 'quests',
              notes: 'Weekly system design quest',
              completedDates: {},
              streak: 0,
              totalCompleted: 0,
              subItems: [],
              createdAt: it.createdAt || new Date().toISOString(),
            }
          );
        } else if (it.id === 'item-lc-sql-quest' && it.title.includes('&')) {
          nextItems.push(
            { ...it, title: 'SQL Quest', subItems: [] },
            {
              id: 'item-lc-maths-quest',
              title: 'Maths Quest',
              frequency: 'two_per_week',
              target: 2,
              unit: 'quests',
              notes: 'Two days a week target',
              completedDates: {},
              streak: 0,
              totalCompleted: 0,
              subItems: [],
              createdAt: it.createdAt || new Date().toISOString(),
            }
          );
        } else {
          nextItems.push(it);
        }
      }
      return { ...sec, items: nextItems };
    }
    return sec;
  });

  if (!sections.some((s) => s.id === 'sec-academics')) {
    const idx = sections.findIndex((s) => s.id === 'sec-academic');
    const academicsSec = {
      id: 'sec-academics',
      name: 'Academics',
      platform: 'custom',
      icon: 'BookOpen',
      color: 'indigo',
      profileUrl: '',
      description: 'College / Academic subjects & coursework',
      syncedStats: null,
      lastSyncedAt: null,
      items: [
        {
          id: 'item-academics-main',
          title: 'Academic Subjects',
          frequency: 'daily',
          target: 1,
          unit: 'sessions',
          notes: 'Daily academic study & lectures',
          completedDates: {},
          streak: 0,
          totalCompleted: 0,
          subItems: [],
          createdAt: new Date().toISOString(),
        },
      ],
    };
    if (idx >= 0) sections.splice(idx, 0, academicsSec);
    else sections.push(academicsSec);
  }

  if (!sections.some((s) => s.id === 'sec-exercise')) {
    sections.push({
      id: 'sec-exercise',
      name: 'Exercise',
      platform: 'custom',
      icon: 'Flame',
      color: 'orange',
      profileUrl: '',
      description: 'Physical fitness — 3 to 4 days per week',
      syncedStats: null,
      lastSyncedAt: null,
      items: [
        {
          id: 'item-exercise-main',
          title: 'Exercise',
          frequency: 'custom_days',
          target: 4,
          unit: 'days',
          notes: '3–4 days a week',
          completedDates: {},
          streak: 0,
          totalCompleted: 0,
          subItems: [],
          createdAt: new Date().toISOString(),
        },
      ],
    });
  }

  const rules = data.rules || DEFAULT_RULES;
  const startDate = data.profile?.startDate || TRACKER_BASELINE_DATE;
  return {
    ...data,
    profile: {
      ...data.profile,
      xp: recomputeTotalXp(sections, rules, startDate),
    },
    sections,
    maiChat: data.maiChat || {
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
    },
  };
}

export const DEFAULT_RULES = {
  minDailyChecks: 5,
  xpPerCheck: 4,
  xpBelowMin: 2,
  strictAfterLowDays: 5,
  missedDayPenalty1: 10,
  missedDayPenalty2Plus: 15,
  pauseNegativeXp: false,
  dayTargets: {
    mon: 5,
    tue: 5,
    wed: 5,
    thu: 5,
    fri: 5,
    sat: 5,
    sun: 6,
  },
  dateOverrides: [],
};

export const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export function getMinChecksForDate(rules = DEFAULT_RULES, dateKey = getTodayKey()) {
  const r = rules || DEFAULT_RULES;
  const overrides = Array.isArray(r.dateOverrides) ? r.dateOverrides : [];
  for (const ov of overrides) {
    const start = ov.startDate;
    const end = ov.endDate || ov.startDate;
    if (start && dateKey >= start && dateKey <= end) {
      return Math.max(1, Number(ov.minChecks) || 1);
    }
  }
  const [y, m, d] = dateKey.split('-').map(Number);
  if (y && m && d) {
    const dayKey = WEEKDAY_KEYS[new Date(y, m - 1, d).getDay()];
    const dayVal = r.dayTargets?.[dayKey];
    if (dayVal !== undefined && dayVal !== null && dayVal !== '') {
      return Math.max(1, Number(dayVal) || 1);
    }
  }
  return Math.max(1, Number(r.minDailyChecks) || DEFAULT_RULES.minDailyChecks);
}

export const MIN_DAILY_CHECKS_FOR_XP = 5;
export const XP_PER_CHECK = 4;

export const RANK_TIERS = [
  { rank: 'F-Rank', title: 'Unawakened', levels: 10, xpPerLevel: 120, color: 'text-slate-300 border-slate-600/50 bg-slate-600/15' },
  { rank: 'E-Rank', title: 'Novice Hunter', levels: 12, xpPerLevel: 150, color: 'text-sky-300 border-sky-500/40 bg-sky-500/15' },
  { rank: 'D-Rank', title: 'Apprentice', levels: 15, xpPerLevel: 190, color: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15' },
  { rank: 'C-Rank', title: 'Code Striker', levels: 18, xpPerLevel: 235, color: 'text-amber-300 border-amber-500/40 bg-amber-500/15' },
  { rank: 'B-Rank', title: 'Vanguard', levels: 22, xpPerLevel: 285, color: 'text-orange-300 border-orange-500/40 bg-orange-500/15' },
  { rank: 'A-Rank', title: 'System Ace', levels: 26, xpPerLevel: 340, color: 'text-rose-300 border-rose-500/40 bg-rose-500/15' },
  { rank: 'S-Rank', title: 'Shadow Monarch', levels: 30, xpPerLevel: 400, color: 'text-cyan-300 border-cyan-400/50 bg-cyan-500/15' },
];

export function getXpBreakdown(
  sections = [],
  rules = DEFAULT_RULES,
  startDate = TRACKER_BASELINE_DATE
) {
  const r = rules || DEFAULT_RULES;
  const xpNormal = Number(r.xpPerCheck) || DEFAULT_RULES.xpPerCheck;
  const xpBelow = Number(r.xpBelowMin) ?? DEFAULT_RULES.xpBelowMin;
  const penalty1 = Number(r.missedDayPenalty1) ?? 10;
  const penalty2Plus = Number(r.missedDayPenalty2Plus) ?? 15;
  const paused = Boolean(r.pauseNegativeXp);

  const todayKey = getTodayKey();
  const dateSet = new Set();
  for (const sec of sections) {
    for (const it of sec.items || []) {
      for (const [k, v] of Object.entries(it.completedDates || {})) {
        if ((Number(v) || 0) > 0) dateSet.add(k);
      }
    }
  }

  let earnedXp = 0;
  for (const dateKey of dateSet) {
    const checks = getChecksForDate(sections, dateKey);
    const minChecks = getMinChecksForDate(r, dateKey);
    earnedXp += checks < minChecks ? checks * xpBelow : checks * xpNormal;
  }

  let penaltyXp = 0;
  const missedDays = [];
  if (!paused && startDate && startDate < todayKey) {
    const [sy, sm, sd] = startDate.split('-').map(Number);
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const cursor = new Date(sy, sm - 1, sd);
    const todayDate = new Date(ty, tm - 1, td);
    let consecutiveMissed = 0;

    while (cursor < todayDate) {
      const key = formatDateKey(cursor);
      const checks = getChecksForDate(sections, key);
      if (checks === 0) {
        consecutiveMissed += 1;
        const pen = consecutiveMissed >= 2 ? penalty2Plus : penalty1;
        penaltyXp += pen;
        missedDays.push({ date: key, penalty: pen, streakDay: consecutiveMissed });
      } else {
        consecutiveMissed = 0;
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return {
    earnedXp,
    penaltyXp,
    totalXp: earnedXp - penaltyXp,
    missedDays,
    paused,
  };
}

export function recomputeTotalXp(
  sections = [],
  rules = DEFAULT_RULES,
  startDate = TRACKER_BASELINE_DATE
) {
  return getXpBreakdown(sections, rules, startDate).totalXp;
}

export function getRankInfo(totalXp = 0) {
  if (totalXp < 0) {
    const baseXpPerLevel = RANK_TIERS[0].xpPerLevel; // 120
    const level = Math.floor(totalXp / baseXpPerLevel) + 1; // 0 for -1..-120, -1 for -121..-240
    const xpInLevel = totalXp - (level - 1) * baseXpPerLevel;
    return {
      rank: 'F-Rank (Debt)',
      title: 'XP Deficit',
      color: 'text-rose-300 border-rose-500/50 bg-rose-500/15',
      level,
      levelInRank: level,
      levelsInRank: RANK_TIERS[0].levels,
      xpInLevel,
      xpForLevel: baseXpPerLevel,
      rankProgressPct: 0,
      nextRank: 'F-Rank',
      totalXp,
    };
  }

  let remaining = totalXp;
  let globalLevel = 1;

  for (let i = 0; i < RANK_TIERS.length; i++) {
    const tier = RANK_TIERS[i];
    const tierTotalXp = tier.levels * tier.xpPerLevel;
    if (remaining < tierTotalXp || i === RANK_TIERS.length - 1) {
      const levelInRank = Math.floor(remaining / tier.xpPerLevel) + 1;
      const xpInLevel = remaining % tier.xpPerLevel;
      const xpForLevel = tier.xpPerLevel;
      return {
        rank: tier.rank,
        title: tier.title,
        color: tier.color,
        level: globalLevel + levelInRank - 1,
        levelInRank,
        levelsInRank: tier.levels,
        xpInLevel,
        xpForLevel,
        rankProgressPct: Math.min(100, Math.round((remaining / tierTotalXp) * 100)),
        nextRank: RANK_TIERS[i + 1]?.rank || 'MAX',
        totalXp,
      };
    }
    remaining -= tierTotalXp;
    globalLevel += tier.levels;
  }

  return {
    rank: 'F-Rank',
    title: 'Unawakened',
    color: RANK_TIERS[0].color,
    level: 1,
    levelInRank: 1,
    levelsInRank: 10,
    xpInLevel: 0,
    xpForLevel: 100,
    rankProgressPct: 0,
    nextRank: 'E-Rank',
    totalXp: 0,
  };
}

export function getChecksForDate(sections = [], dateKey) {
  let total = 0;
  for (const sec of sections) {
    for (const it of sec.items || []) {
      if ((it.completedDates?.[dateKey] || 0) > 0) {
        total += 1;
      }
    }
  }
  return total;
}

export function getCheckedQuestTitles(sections = [], dateKey) {
  const titles = [];
  for (const sec of sections) {
    for (const it of sec.items || []) {
      if ((it.completedDates?.[dateKey] || 0) > 0) {
        titles.push(`${sec.name}: ${it.title}`);
      }
    }
  }
  return titles;
}

export function getLowCheckDaysStreak(
  sections = [],
  rules = DEFAULT_RULES,
  startDate = TRACKER_BASELINE_DATE
) {
  let lowDays = 0;
  const cursor = new Date();
  for (let i = 0; i < 14; i++) {
    const key = formatDateKey(cursor);
    if (startDate && key < startDate) {
      break;
    }
    const minForDay = getMinChecksForDate(rules, key);
    const count = getChecksForDate(sections, key);
    if (count <= minForDay) {
      lowDays += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return lowDays;
}

export function getMaiSenseiStatus(
  sections = [],
  rules = DEFAULT_RULES,
  startDate = TRACKER_BASELINE_DATE
) {
  const todayKey = getTodayKey();
  const minChecks = getMinChecksForDate(rules, todayKey);
  const strictDays = Number(rules?.strictAfterLowDays) || DEFAULT_RULES.strictAfterLowDays;
  const todayChecks = getChecksForDate(sections, todayKey);
  const lowDays = getLowCheckDaysStreak(sections, rules, startDate);

  if (todayChecks >= minChecks + 4) {
    return {
      mood: 'ecstatic',
      todayChecks,
      lowDays,
      headline: `${todayChecks} checks today — S-Tier pace!`,
      message: `Impressive work, Hemanth. At ${todayChecks} checks a day, you'll clear a full rank every month.`,
    };
  }
  if (todayChecks >= minChecks + 2) {
    return {
      mood: 'proud',
      todayChecks,
      lowDays,
      headline: `${todayChecks} checks today — Rank-up pace!`,
      message: `Great momentum today (${todayChecks} checks). Keep hitting ${minChecks + 2}–${minChecks + 4} daily and your next rank is right around the corner.`,
    };
  }
  if (todayChecks >= minChecks + 1) {
    return {
      mood: 'good',
      todayChecks,
      lowDays,
      headline: `${todayChecks} checks today — Safe & steady`,
      message: `You passed the ${minChecks + 1}-check mark today. Solid consistency — push for ${minChecks + 2}+ if you want faster rank-ups.`,
    };
  }
  if (lowDays >= strictDays) {
    return {
      mood: 'strict',
      todayChecks,
      lowDays,
      headline: `Strict Alert: ${lowDays} days at ≤ ${minChecks} checks`,
      message: `${lowDays} days in a row without proper check-ins (${todayChecks} today). Stop making excuses — lock in and clear at least ${minChecks + 1} checks right now.`,
    };
  }
  return {
    mood: 'warning',
    todayChecks,
    lowDays,
    headline: `${todayChecks}/${minChecks} checks today`,
    message:
      todayChecks < minChecks
        ? `You're at ${todayChecks}/${minChecks} checks today (+${rules?.xpBelowMin ?? 2} XP each). Hit ${minChecks} to unlock ${rules?.xpPerCheck ?? 4} XP/check!`
        : `You hit ${minChecks} checks, but ≤ ${minChecks} is the bare minimum. Aim for ${minChecks + 1}+!`,
  };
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

  return suggestions;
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
