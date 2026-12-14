import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
} from 'lucide-react';
import {
  COLOR_THEMES,
  getMonthDays,
  getTodayKey,
} from '../utils/trackerHelpers';

export default function CheckInView({
  state,
  onToggleDate,
  onSelectSection,
  onReorderColumns,
}) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [sectionFilter, setSectionFilter] = useState('all');
  const [draggedId, setDraggedId] = useState(null);

  const today = getTodayKey();
  const monthDays = getMonthDays(year, month);
  const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  // Flatten all items and sort by saved checkInColumnOrder
  const allColumns = state.sections.flatMap((sec) =>
    (sec.items || []).map((item) => ({
      section: sec,
      item,
    }))
  );

  const savedOrder = Array.isArray(state.checkInColumnOrder)
    ? state.checkInColumnOrder
    : [];

  const orderedAll = [...allColumns].sort((a, b) => {
    const idxA = savedOrder.indexOf(a.item.id);
    const idxB = savedOrder.indexOf(b.item.id);
    if (idxA === -1 && idxB === -1) return 0;
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });

  const columns = orderedAll.filter(
    ({ section }) => sectionFilter === 'all' || section.id === sectionFilter
  );

  function moveColumn(itemId, direction) {
    const fullIds = orderedAll.map((c) => c.item.id);
    const visibleIds = columns.map((c) => c.item.id);
    const visIdx = visibleIds.indexOf(itemId);
    const targetVisIdx = visIdx + direction;
    if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleIds.length) return;

    const targetId = visibleIds[targetVisIdx];
    const fromIdx = fullIds.indexOf(itemId);
    const toIdx = fullIds.indexOf(targetId);
    const next = [...fullIds];
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, itemId);
    onReorderColumns(next);
  }

  function handleDrop(targetId) {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const fullIds = orderedAll.map((c) => c.item.id);
    const fromIdx = fullIds.indexOf(draggedId);
    const toIdx = fullIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      return;
    }
    const next = [...fullIds];
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, draggedId);
    onReorderColumns(next);
    setDraggedId(null);
  }

  return (
    <div className="space-y-4">
      {/* Header & Month Switcher */}
      <div className="clean-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
        <div>
          <h2 className="font-anime text-xl font-bold text-white">
            Monthly Check-In
          </h2>
          <p className="text-xs text-slate-400">
            Drag column headers or use ◀ ▶ arrows to rearrange positions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={prevMonth}
            className="rounded-lg border border-slate-700 bg-[#0d1117] p-1.5 text-slate-300 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-32 text-center font-anime text-sm font-bold text-white">
            {monthLabel}
          </span>
          <button
            onClick={nextMonth}
            className="rounded-lg border border-slate-700 bg-[#0d1117] p-1.5 text-slate-300 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Section Filter Pills (single scrollable row on mobile) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setSectionFilter('all')}
          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            sectionFilter === 'all'
              ? 'bg-sky-600 text-white'
              : 'border border-slate-800 bg-[#141923] text-slate-400 hover:text-white'
          }`}
        >
          All Sections
        </button>
        {state.sections.map((sec) => (
          <button
            key={sec.id}
            onClick={() => setSectionFilter(sec.id)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              sectionFilter === sec.id
                ? 'bg-sky-600 text-white'
                : 'border border-slate-800 bg-[#141923] text-slate-400 hover:text-white'
            }`}
          >
            {sec.name}
          </button>
        ))}
      </div>

      {/* Vertical Monthly Matrix Table */}
      <div className="clean-panel overflow-hidden rounded-2xl">
        <div className="max-h-[68vh] overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 z-20 bg-[#10151f]">
              <tr className="border-b border-slate-800">
                <th className="sticky left-0 z-30 min-w-20 border-r border-slate-800 bg-[#10151f] px-2 py-2.5 font-anime text-[11px] font-bold uppercase tracking-wider text-slate-300 sm:min-w-28 sm:px-3 sm:text-xs">
                  Day
                </th>
                {columns.map(({ section, item }, colIdx) => {
                  const theme = COLOR_THEMES[section.color] || COLOR_THEMES.sky;
                  const monthTotal = monthDays.reduce(
                    (sum, d) => sum + ((item.completedDates?.[d.key] || 0) > 0 ? 1 : 0),
                    0
                  );
                  return (
                    <th
                      key={item.id}
                      draggable
                      onDragStart={() => setDraggedId(item.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDrop(item.id)}
                      onDragEnd={() => setDraggedId(null)}
                      className={`min-w-26 cursor-grab border-r border-slate-800/70 px-2 py-2 text-center align-top transition last:border-r-0 active:cursor-grabbing sm:min-w-30 sm:px-2.5 ${
                        draggedId === item.id ? 'opacity-40' : ''
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-center gap-1">
                        <GripVertical className="h-3 w-3 shrink-0 text-slate-600" />
                        <button
                          onClick={() => onSelectSection(section.id)}
                          className={`inline-block rounded border px-1.5 py-0.5 text-[9px] font-semibold ${theme.badge}`}
                        >
                          {section.name}
                        </button>
                      </div>
                      <div className="text-xs font-semibold leading-tight text-white">
                        {item.title}
                      </div>
                      <div className="mt-1.5 flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveColumn(item.id, -1)}
                          disabled={colIdx === 0}
                          title="Move column left"
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <span className="font-mono-num text-[10px] text-slate-400">
                          {monthTotal}d
                        </span>
                        <button
                          type="button"
                          onClick={() => moveColumn(item.id, 1)}
                          disabled={colIdx === columns.length - 1}
                          title="Move column right"
                          className="rounded p-0.5 text-slate-500 hover:bg-slate-800 hover:text-white disabled:opacity-25"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60">
              {monthDays.map((day) => {
                const isToday = day.key === today;
                return (
                  <tr
                    key={day.key}
                    className={
                      isToday
                        ? 'bg-sky-500/10'
                        : 'hover:bg-slate-800/30'
                    }
                  >
                    <td
                      className={`sticky left-0 z-10 border-r border-slate-800 px-2 py-1.5 font-mono-num text-[11px] sm:px-3 sm:text-xs ${
                        isToday
                          ? 'bg-[#132234] font-bold text-sky-300'
                          : 'bg-[#141923] text-slate-300'
                      }`}
                    >
                      <span>{day.dayNum}</span>{' '}
                      <span className="text-[10px] text-slate-500 sm:text-[11px]">
                        {day.weekday}
                      </span>
                      {isToday && (
                        <span className="ml-1 hidden rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-300 sm:inline">
                          TODAY
                        </span>
                      )}
                    </td>

                    {columns.map(({ section, item }) => {
                      const count = item.completedDates?.[day.key] || 0;
                      const ticked = count > 0;
                      return (
                        <td
                          key={item.id}
                          className="border-r border-slate-800/50 px-1.5 py-1.5 text-center last:border-r-0 sm:px-2"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleDate(section.id, item.id, day.key)}
                            title={`${item.title} (${day.key})`}
                            className={`mx-auto flex h-7 w-7 items-center justify-center rounded-md border transition sm:h-6 sm:w-6 ${
                              ticked
                                ? 'border-emerald-500/70 bg-emerald-500/25 text-emerald-300'
                                : isToday
                                ? 'border-sky-500/50 bg-[#0d1117] text-transparent hover:border-sky-400'
                                : 'border-slate-800 bg-[#0d1117] text-transparent hover:border-slate-600'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
