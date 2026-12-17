import { useEffect, useMemo, useState } from 'react';
import { useWorkspace } from '../context/workspaceStore';
import type { Lead } from '../types/outbound';

function countTouchesInWindow(leads: Lead[], days: number, nowMs: number): number {
  const cutoff = nowMs - days * 24 * 60 * 60 * 1000;
  let count = 0;

  for (const lead of leads) {
    const timestamps = [lead.touch1At, lead.touch2At, lead.touch3At];
    for (const ts of timestamps) {
      if (!ts) continue;
      const ms = new Date(ts).getTime();
      if (!Number.isNaN(ms) && ms >= cutoff) {
        count += 1;
      }
    }
  }

  return count;
}

function isContacted(lead: Lead): boolean {
  return (
    Boolean(lead.touch1At) ||
    Boolean(lead.touch2At) ||
    Boolean(lead.touch3At) ||
    lead.status === 'touch1_sent' ||
    lead.status === 'touch2_sent' ||
    lead.status === 'touch3_sent' ||
    lead.status === 'replied_positive' ||
    lead.status === 'replied_negative' ||
    lead.status === 'booked'
  );
}

export function AnalyticsPage() {
  const {
    workspaces,
    activeWorkspace,
    cohorts,
    leads,
    allWorkspacesCohorts,
    allWorkspacesLeads,
    loadAllWorkspacesData,
  } = useWorkspace();

  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [nowSnapshot] = useState(() => Date.now());

  useEffect(() => {
    if (scope === 'all') {
      void loadAllWorkspacesData();
    }
  }, [scope, loadAllWorkspacesData]);

  const scopedLeads = scope === 'all' ? allWorkspacesLeads : leads;
  const scopedCohorts = scope === 'all' ? allWorkspacesCohorts : cohorts;

  const workspaceNameById = useMemo(
    () => new Map(workspaces.map((ws) => [ws.id, ws.name])),
    [workspaces]
  );

  const metrics = useMemo(() => {
    const totalLeads = scopedLeads.length;
    const touches7d = countTouchesInWindow(scopedLeads, 7, nowSnapshot);
    const touches30d = countTouchesInWindow(scopedLeads, 30, nowSnapshot);
    const contacted = scopedLeads.filter(isContacted).length;
    const positiveReplies = scopedLeads.filter(
      (l) => l.status === 'replied_positive' || l.status === 'booked'
    ).length;
    const totalReplies = scopedLeads.filter(
      (l) =>
        l.status === 'replied_positive' ||
        l.status === 'replied_negative' ||
        l.status === 'booked'
    ).length;
    const booked = scopedLeads.filter((l) => l.status === 'booked').length;

    const denominator = contacted > 0 ? contacted : totalLeads;
    const replyRatePct =
      denominator > 0 ? ((totalReplies / denominator) * 100).toFixed(1) : '0.0';
    const positiveReplyRatePct =
      denominator > 0
        ? ((positiveReplies / denominator) * 100).toFixed(1)
        : '0.0';

    return {
      totalLeads,
      touches7d,
      touches30d,
      replyRatePct,
      positiveReplyRatePct,
      booked,
      totalReplies,
      positiveReplies,
    };
  }, [scopedLeads, nowSnapshot]);

  const cohortRows = useMemo(() => {
    return scopedCohorts.map((cohort) => {
      const cohortLeads = scopedLeads.filter((l) => l.cohortId === cohort.id);
      const total = cohortLeads.length;
      const touches = cohortLeads.reduce((acc, l) => {
        return (
          acc +
          (l.touch1At ? 1 : 0) +
          (l.touch2At ? 1 : 0) +
          (l.touch3At ? 1 : 0)
        );
      }, 0);
      const replies = cohortLeads.filter(
        (l) =>
          l.status === 'replied_positive' ||
          l.status === 'replied_negative' ||
          l.status === 'booked'
      ).length;
      const positive = cohortLeads.filter(
        (l) => l.status === 'replied_positive' || l.status === 'booked'
      ).length;
      const booked = cohortLeads.filter((l) => l.status === 'booked').length;
      const replyPct = total > 0 ? Math.round((replies / total) * 100) : 0;
      const positivePct = total > 0 ? Math.round((positive / total) * 100) : 0;

      return {
        id: cohort.id,
        name: cohort.name,
        workspaceName: workspaceNameById.get(cohort.workspaceId) ?? 'Workspace',
        total,
        touches,
        replies,
        positive,
        booked,
        replyPct,
        positivePct,
      };
    });
  }, [scopedCohorts, scopedLeads, workspaceNameById]);

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Analytics
          </h2>
          <p className="text-[12px] text-zinc-500">
            Sprint conversion metrics for{' '}
            {scope === 'all' ? 'all client workspaces' : activeWorkspace.name}.
          </p>
        </div>

        <div
          className="inline-flex p-0.5 bg-zinc-100 rounded-md border border-zinc-200/70 self-start sm:self-auto"
          role="tablist"
          aria-label="Analytics scope"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'active'}
            onClick={() => setScope('active')}
            className={`px-3 py-1 text-[12px] font-medium rounded transition-colors ${
              scope === 'active'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            {activeWorkspace.name}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'all'}
            onClick={() => setScope('all')}
            className={`px-3 py-1 text-[12px] font-medium rounded transition-colors ${
              scope === 'all'
                ? 'bg-white text-zinc-900 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            All Workspaces ({workspaces.length})
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Total Leads
          </div>
          <div className="mt-1 text-[20px] font-semibold text-zinc-900 tabular-nums">
            {metrics.totalLeads}
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Touches Sent (7d / 30d)
          </div>
          <div className="mt-1 text-[20px] font-semibold text-zinc-900 tabular-nums">
            {metrics.touches7d}{' '}
            <span className="text-[13px] font-normal text-zinc-400">
              / {metrics.touches30d}
            </span>
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Reply Rate
          </div>
          <div className="mt-1 text-[20px] font-semibold text-zinc-900 tabular-nums">
            {metrics.replyRatePct}%
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Positive Reply Rate
          </div>
          <div className="mt-1 text-[20px] font-semibold text-emerald-700 tabular-nums">
            {metrics.positiveReplyRatePct}%
          </div>
        </div>

        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Meetings Booked
          </div>
          <div className="mt-1 text-[20px] font-semibold text-teal-700 tabular-nums">
            {metrics.booked}
          </div>
        </div>
      </div>

      {/* Cohort Comparison Table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-zinc-900">
            Cohort Comparison
          </h3>
          <span className="text-[11px] text-zinc-500 tabular-nums">
            {cohortRows.length} cohorts
          </span>
        </div>

        {cohortRows.length === 0 ? (
          <div className="py-10 text-center text-[12px] text-zinc-500">
            No cohorts to compare yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  <th className="py-2 px-4">Cohort</th>
                  {scope === 'all' && <th className="py-2 px-4">Workspace</th>}
                  <th className="py-2 px-4 text-right">Leads</th>
                  <th className="py-2 px-4 text-right">Touches</th>
                  <th className="py-2 px-4 w-48">Reply Rate</th>
                  <th className="py-2 px-4 w-48">Positive Rate</th>
                  <th className="py-2 px-4 text-right">Booked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-[12px] tabular-nums">
                {cohortRows.map((row) => (
                  <tr key={row.id} className="hover:bg-zinc-50/70">
                    <td className="py-2.5 px-4 font-medium text-zinc-900">
                      {row.name}
                    </td>
                    {scope === 'all' && (
                      <td className="py-2.5 px-4 text-zinc-500">
                        {row.workspaceName}
                      </td>
                    )}
                    <td className="py-2.5 px-4 text-right text-zinc-700">
                      {row.total}
                    </td>
                    <td className="py-2.5 px-4 text-right text-zinc-700">
                      {row.touches}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-zinc-800 rounded-full"
                            style={{ width: `${row.replyPct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-zinc-700">
                          {row.replyPct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${row.positivePct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-emerald-700 font-medium">
                          {row.positivePct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-teal-700">
                      {row.booked}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
