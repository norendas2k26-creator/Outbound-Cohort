import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Check,
  ChevronsUpDown,
  Inbox,
  Layers,
  Plus,
  Settings,
  Upload,
  Users,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../context/workspaceStore';
import { CreateWorkspaceModal } from './CreateWorkspaceModal';

const NAV_ITEMS = [
  { to: '/', label: 'Daily Queue', icon: Inbox },
  { to: '/leads', label: 'All Leads', icon: Users },
  { to: '/cohorts', label: 'Cohorts', icon: Layers },
  { to: '/import', label: 'Import CSV', icon: Upload },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
] as const;

export function Sidebar() {
  const { workspaces, activeWorkspace, loading, setActiveWorkspaceId } =
    useWorkspace();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const workspaceName = activeWorkspace?.name ?? (loading ? 'Loading...' : 'No Workspace');
  const workspaceLabel = activeWorkspace?.clientLabel ?? 'Isolated workspace';
  const workspaceInitials = workspaceName.slice(0, 2).toUpperCase();

  return (
    <>
      <aside className="w-[220px] shrink-0 h-full bg-[#f7f7f8] border-r border-zinc-200 flex flex-col select-none">
        {/* Brand header */}
        <div className="h-12 px-3 flex items-center gap-2 border-b border-zinc-200/80">
          <div className="w-6 h-6 rounded-md bg-zinc-900 text-white flex items-center justify-center shrink-0">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13px] font-semibold tracking-tight text-zinc-900">
            SprintPulse
          </span>
          <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded bg-zinc-200/70 text-zinc-600">
            BETA
          </span>
        </div>

        {/* Workspace Switcher dropdown */}
        <div className="p-2.5 border-b border-zinc-200/80" ref={dropdownRef}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md bg-white border border-zinc-200 hover:border-zinc-300 shadow-[0_1px_1px_rgba(0,0,0,0.03)] text-left transition-colors"
              aria-expanded={switcherOpen}
              aria-label="Switch client workspace"
            >
              <div className="min-w-0 flex items-center gap-2">
                <span className="w-5 h-5 rounded bg-zinc-900 text-white text-[10px] font-semibold flex items-center justify-center shrink-0">
                  {workspaceInitials}
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-medium text-zinc-900 truncate leading-tight">
                    {workspaceName}
                  </div>
                  <div className="text-[10px] text-zinc-500 truncate leading-tight">
                    {workspaceLabel}
                  </div>
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-md shadow-lg py-1 z-30">
                <div className="px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                  Client Workspaces
                </div>
                <div className="max-h-56 overflow-y-auto">
                  {workspaces.map((ws) => {
                    const isSelected = ws.id === activeWorkspace?.id;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => {
                          setActiveWorkspaceId(ws.id);
                          setSwitcherOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left hover:bg-zinc-100/80 transition-colors ${
                          isSelected ? 'bg-zinc-50' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12px] font-medium text-zinc-900 truncate">
                            {ws.name}
                          </div>
                          <div className="text-[10px] text-zinc-500 tabular-nums">
                            {ws.sentToday} / {ws.dailySendCap} sent today
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-1 pt-1 border-t border-zinc-100 px-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setCreateModalOpen(true);
                    }}
                    className="w-full px-2 py-1.5 rounded flex items-center gap-1.5 text-[12px] font-medium text-zinc-700 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-zinc-500" />
                    <span>Create Workspace</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto" aria-label="Main">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.05)] border border-zinc-200/80'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/50 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 text-zinc-500" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Workspace isolation footer */}
        <div className="p-3 border-t border-zinc-200/80 text-[11px] text-zinc-500">
          <div className="flex items-center justify-between">
            <span>Workspace isolated</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          </div>
          <div className="mt-0.5 text-[10px] text-zinc-400 truncate">
            {activeWorkspace?.senderEmail ?? '—'}
          </div>
        </div>
      </aside>

      <CreateWorkspaceModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </>
  );
}
