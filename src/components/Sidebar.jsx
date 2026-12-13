import {
  Bell,
  LayoutDashboard,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SectionIcon } from './IconPicker';
import { COLOR_THEMES, getItemProgress, getRankInfo } from '../utils/trackerHelpers';

export default function Sidebar({
  state,
  activeView,
  onSelectView,
  onOpenAddSection,
  onDeleteSection,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
}) {
  const rank = getRankInfo(state.profile?.xp || 0);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-800/80 bg-[#0b0d18]/95 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand & Hunter Card */}
        <div className="border-b border-slate-800/80 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-600 to-cyan-500 shadow-lg shadow-fuchsia-500/20">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="font-anime text-lg font-bold tracking-wider text-white">
                  KURO<span className="text-fuchsia-400">QUEST</span>
                </h1>
                <p className="text-[10px] uppercase tracking-widest text-slate-400">
                  Personal System v2.0
                </p>
              </div>
            </div>
            <button
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Hunter XP & Rank */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-[#111426]/90 p-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">
                  {state.profile?.hunterName || 'Shadow Coder'}
                </div>
                <div className="text-[11px] text-slate-400">{rank.title}</div>
              </div>
              <span
                className={`rounded-md border px-2 py-0.5 font-anime text-xs font-bold ${rank.color}`}
              >
                {rank.rank}
              </span>
            </div>
            <div className="mt-2.5">
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span className="font-mono-num">LV. {rank.level}</span>
                <span className="font-mono-num">{rank.xpInLevel} / 100 XP</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-400 transition-all duration-500"
                  style={{ width: `${rank.xpInLevel}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Main Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <div className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Command Center
          </div>
          <button
            onClick={() => {
              onSelectView('dashboard');
              onCloseMobile();
            }}
            className={`mb-1 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeView === 'dashboard'
                ? 'bg-gradient-to-r from-fuchsia-500/20 to-cyan-500/10 text-white border border-fuchsia-500/30 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard className="h-4 w-4 text-fuchsia-400" />
              <span>Daily Command Deck</span>
            </span>
          </button>

          <button
            onClick={() => {
              onSelectView('reminders');
              onCloseMobile();
            }}
            className={`mb-4 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activeView === 'reminders'
                ? 'bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/10 text-white border border-cyan-500/30 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-cyan-400" />
              <span>Sensei & Reminders</span>
            </span>
          </button>

          {/* Sections Header */}
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Quest Sections ({state.sections.length})
            </span>
            <button
              onClick={onOpenAddSection}
              title="Add new section to navbar"
              className="flex items-center gap-1 rounded-md border border-fuchsia-500/30 bg-fuchsia-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-fuchsia-300 transition hover:bg-fuchsia-500/20"
            >
              <Plus className="h-3 w-3" />
              Add
            </button>
          </div>

          <div className="space-y-1">
            {state.sections.map((sec) => {
              const isActive = activeView === sec.id;
              const theme = COLOR_THEMES[sec.color] || COLOR_THEMES.fuchsia;
              const totalItems = sec.items?.length || 0;
              const completedItems = (sec.items || []).filter(
                (it) => getItemProgress(it).isComplete
              ).length;

              return (
                <div
                  key={sec.id}
                  className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-sm transition ${
                    isActive
                      ? 'border border-slate-700 bg-slate-800/80 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                  }`}
                >
                  <button
                    onClick={() => {
                      onSelectView(sec.id);
                      onCloseMobile();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${theme.badge}`}
                    >
                      <SectionIcon name={sec.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate font-medium">{sec.name}</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {sec.profileUrl && (
                      <span
                        title="Profile URL linked"
                        className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                      />
                    )}
                    <span className="font-mono-num text-[11px] text-slate-400">
                      {completedItems}/{totalItems}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteSection(sec.id);
                      }}
                      title={`Remove ${sec.name} section`}
                      className="hidden rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-400 group-hover:block"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800/80 p-3">
          <button
            onClick={onOpenSettings}
            className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-slate-400" />
              <span>Settings & API Keys</span>
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
              Local
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
