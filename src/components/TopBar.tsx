import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Send, User } from 'lucide-react';
import { useAuth } from '../context/authStore';
import { useWorkspace } from '../context/workspaceStore';

export function TopBar() {
  const { user, signOut } = useAuth();
  const { activeWorkspace } = useWorkspace();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const sentToday = activeWorkspace?.sentToday ?? 0;
  const dailySendCap = activeWorkspace?.dailySendCap ?? 20;
  const capRatio = dailySendCap > 0 ? sentToday / dailySendCap : 0;

  const badgeTone =
    capRatio >= 1
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : capRatio >= 0.8
        ? 'bg-amber-50 text-amber-700 border-amber-200'
        : 'bg-zinc-100 text-zinc-700 border-zinc-200';

  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'User';
  const email = user?.email || '';
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    setMenuOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <header className="h-12 shrink-0 bg-white border-b border-zinc-200 px-5 flex items-center justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <h1 className="text-[13px] font-semibold text-zinc-900 truncate">
          {activeWorkspace?.name ?? 'Loading workspace...'}
        </h1>
        {activeWorkspace && (
          <>
            <span className="text-zinc-300">/</span>
            <span className="text-[12px] text-zinc-500 truncate">
              {activeWorkspace.clientLabel}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        {/* Daily send cap badge */}
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[12px] font-medium tabular-nums ${badgeTone}`}
          title="Daily workspace send cap"
        >
          <Send className="w-3 h-3" />
          <span>
            {sentToday} / {dailySendCap} sent today
          </span>
        </div>

        {/* User avatar menu */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-md hover:bg-zinc-100 transition-colors"
            aria-expanded={menuOpen}
            aria-label="User account menu"
          >
            <span className="w-6 h-6 rounded-full bg-zinc-900 text-white text-[11px] font-semibold flex items-center justify-center">
              {initials}
            </span>
            <span className="text-[12px] font-medium text-zinc-700 hidden sm:inline">
              {displayName}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 bg-white border border-zinc-200 rounded-md shadow-lg py-1 z-30">
              <div className="px-3 py-2 border-b border-zinc-100">
                <div className="text-[12px] font-medium text-zinc-900 truncate">
                  {displayName}
                </div>
                <div className="text-[11px] text-zinc-500 truncate">{email}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate('/settings');
                }}
                className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-zinc-700 hover:bg-zinc-50 text-left"
              >
                <User className="w-3.5 h-3.5 text-zinc-400" />
                <span>Workspace settings</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-rose-600 hover:bg-rose-50/70 text-left"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>

        {/* Direct logout button */}
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 transition-colors"
          title="Sign out"
        >
          <LogOut className="w-3.5 h-3.5 text-zinc-500" />
          <span className="hidden md:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}
