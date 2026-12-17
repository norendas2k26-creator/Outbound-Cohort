import { CheckCircle2, Clock, Send } from 'lucide-react';
import { StatusBadge, TouchBadge } from '../components/StatusBadges';
import { useWorkspace } from '../lib/workspaceContext';

export function DailyQueuePage() {
  const { activeWorkspace, leads, markLeadSent } = useWorkspace();
  const queuedLeads = leads.filter((lead) => lead.status === 'queued');
  const remainingCap = Math.max(
    0,
    activeWorkspace.dailySendCap - activeWorkspace.sentToday
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Daily Queue
          </h2>
          <p className="text-[12px] text-zinc-500">
            Touch 1–3 follow-up sprint due today for {activeWorkspace.name}.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-zinc-600 bg-white border border-zinc-200 rounded-md px-2.5 py-1 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-zinc-400" />
          <span>{remainingCap} sends remaining today</span>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              <th className="py-2 px-3">Lead</th>
              <th className="py-2 px-3">Company &amp; Role</th>
              <th className="py-2 px-3">Cohort</th>
              <th className="py-2 px-3">Stage</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3">Notes</th>
              <th className="py-2 px-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-[12px]">
            {queuedLeads.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-zinc-500">
                  <div className="inline-flex flex-col items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    <span className="font-medium text-zinc-700">
                      Queue clear for {activeWorkspace.name}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      All scheduled touches for today have been completed.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              queuedLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className="hover:bg-zinc-50/80 transition-colors"
                >
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-zinc-900">
                      {lead.fullName}
                    </div>
                    <div className="text-[11px] text-zinc-500">{lead.email}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="text-zinc-900">{lead.company}</div>
                    <div className="text-[11px] text-zinc-500">{lead.role}</div>
                  </td>
                  <td className="py-2.5 px-3 text-zinc-600 max-w-[180px] truncate">
                    {lead.cohortName}
                  </td>
                  <td className="py-2.5 px-3">
                    <TouchBadge stage={lead.currentTouch} />
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="py-2.5 px-3 text-zinc-500 max-w-[220px] truncate">
                    {lead.notes ?? '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => markLeadSent(lead.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-medium transition-colors"
                    >
                      <Send className="w-3 h-3" />
                      <span>Mark Sent</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
