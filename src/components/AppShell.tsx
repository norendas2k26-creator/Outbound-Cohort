import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/authStore';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell() {
  const { profile } = useAuth();
  const [nowSnapshot] = useState(() => Date.now());
  const isTrial = profile?.subscription_status === 'trial';

  const daysRemaining = profile?.trial_ends_at
    ? Math.max(
        0,
        Math.ceil(
          (new Date(profile.trial_ends_at).getTime() - nowSnapshot) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 14;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#fafafa] text-zinc-900">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar />
        {isTrial && (
          <div className="shrink-0 bg-amber-50/80 border-b border-amber-200/80 px-5 py-1.5 flex items-center justify-between text-[11px] text-amber-900">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-amber-600 shrink-0" />
              <span>
                {daysRemaining === 0
                  ? 'Your free trial ends today.'
                  : `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left in your free trial.`}
              </span>
            </div>
            <Link
              to="/settings"
              className="font-semibold text-amber-950 hover:underline"
            >
              Upgrade to Pro &rarr;
            </Link>
          </div>
        )}
        <main className="flex-1 overflow-y-auto px-6 py-5">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
