import {
  Bell,
  CheckSquare,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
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
  onOpenProfile,
  onLogout,
  loggingOut = false,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const rank = getRankInfo(state.profile?.xp || 0);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-800/80 bg-[#10151f] transition-all duration-200 lg:static lg:translate-x-0 ${
          collapsed ? 'lg:w-16' : 'lg:w-68'
        } w-68 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand & Collapse Toggle */}
        <div className="border-b border-slate-800/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              title="Click to view Ranks, Levels & XP breakdown"
              className={`flex items-center gap-2.5 text-left transition hover:opacity-85 ${
                collapsed ? 'lg:mx-auto' : ''
              }`}
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400"
              >
                <Sparkles className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <h1 className="font-anime text-base font-bold tracking-wider text-white">
                    MAI <span className="text-sky-400">TRACKER</span>
                  </h1>
                  <p className="truncate text-[10px] text-slate-400">
                    {state.profile?.hunterName || 'Hemanth'} · {rank.rank}
                  </p>
                </div>
              )}
            </button>

            <button
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:block"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <button
              onClick={onCloseMobile}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {!collapsed && (
            <button
              type="button"
              onClick={onOpenProfile}
              title="Click to view Ranks, Levels & XP breakdown"
              className="mt-3 block w-full text-left transition hover:opacity-90"
            >
              <div className="mb-1 flex justify-between font-mono-num text-[10px] text-slate-400">
                <span className={rank.level <= 0 ? 'text-rose-400 font-semibold' : ''}>
                  LV. {rank.level}
                </span>
                <span className={rank.totalXp < 0 ? 'text-rose-400 font-semibold' : ''}>
                  {rank.xpInLevel}/{rank.xpForLevel} XP
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    rank.totalXp < 0 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, Math.round((rank.xpInLevel / rank.xpForLevel) * 100))
                    )}%`,
                  }}
                />
              </div>
            </button>
          )}
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3">
          <button
            onClick={() => {
              onSelectView('dashboard');
              onCloseMobile();
            }}
            title="Today’s Board"
            className={`mb-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition ${
              collapsed ? 'lg:justify-center' : ''
            } ${
              activeView === 'dashboard'
                ? 'border border-sky-500/30 bg-sky-500/15 text-sky-300'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Today’s Board</span>}
          </button>

          <button
            onClick={() => {
              onSelectView('checkin');
              onCloseMobile();
            }}
            title="Daily Check-In"
            className={`mb-1 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition ${
              collapsed ? 'lg:justify-center' : ''
            } ${
              activeView === 'checkin'
                ? 'border border-sky-500/30 bg-sky-500/15 text-sky-300'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <CheckSquare className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Daily Check-In</span>}
          </button>

          <button
            onClick={() => {
              onSelectView('reminders');
              onCloseMobile();
            }}
            title="Reminders & Mai Sensei"
            className={`mb-4 flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition ${
              collapsed ? 'lg:justify-center' : ''
            } ${
              activeView === 'reminders'
                ? 'border border-sky-500/30 bg-sky-500/15 text-sky-300'
                : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
            }`}
          >
            <Bell className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Reminders & Mai Sensei</span>}
          </button>

          {!collapsed ? (
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                Sections ({state.sections.length})
              </span>
              <button
                onClick={onOpenAddSection}
                title="Add new section to navbar"
                className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 transition hover:border-sky-500/40 hover:text-white"
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
            </div>
          ) : (
            <div className="mb-2 flex justify-center">
              <button
                onClick={onOpenAddSection}
                title="Add new section"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-sky-300 hover:border-sky-500/40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="space-y-0.5">
            {state.sections.map((sec) => {
              const isActive = activeView === sec.id;
              const theme = COLOR_THEMES[sec.color] || COLOR_THEMES.sky;
              const totalItems = sec.items?.length || 0;
              const completedItems = (sec.items || []).filter(
                (it) => getItemProgress(it).isComplete
              ).length;

              return (
                <div
                  key={sec.id}
                  className={`group flex items-center justify-between rounded-xl px-2 py-1.5 text-sm transition ${
                    collapsed ? 'lg:justify-center' : ''
                  } ${
                    isActive
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                  }`}
                >
                  <button
                    onClick={() => {
                      onSelectView(sec.id);
                      onCloseMobile();
                    }}
                    title={`${sec.name} (${completedItems}/${totalItems})`}
                    className={`flex min-w-0 items-center gap-2.5 text-left ${
                      collapsed ? '' : 'flex-1'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${theme.badge}`}
                    >
                      <SectionIcon name={sec.icon} className="h-3.5 w-3.5" />
                    </span>
                    {!collapsed && (
                      <span className="truncate text-xs font-medium">{sec.name}</span>
                    )}
                  </button>

                  {!collapsed && (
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
                        title={`Remove ${sec.name}`}
                        className="hidden rounded p-1 text-slate-500 hover:text-rose-400 group-hover:block"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div
          className={`flex items-center gap-2 border-t border-slate-800/80 p-2.5 ${
            collapsed ? 'lg:flex-col' : ''
          }`}
        >
          <button
            onClick={onOpenSettings}
            title="Settings"
            className={`flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white ${
              collapsed ? 'w-full' : 'flex-1'
            }`}
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Settings</span>}
          </button>
          <button
            onClick={onLogout}
            disabled={loggingOut}
            title={loggingOut ? 'Signing out...' : 'Sign out'}
            className="flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </aside>
    </>
  );
}
