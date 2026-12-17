import { useWorkspace } from '../lib/workspaceContext';

export function AnalyticsPage() {
  const { activeWorkspace, cohorts } = useWorkspace();

  const totals = cohorts.reduce(
    (acc, cohort) => {
      acc.leads += cohort.totalLeads;
      acc.replied += cohort.repliedCount;
      acc.booked += cohort.bookedCount;
      return acc;
    },
    { leads: 0, replied: 0, booked: 0 }
  );

  const replyRate =
    totals.leads > 0 ? ((totals.replied / totals.leads) * 100).toFixed(1) : '0';
  const bookRate =
    totals.leads > 0 ? ((totals.booked / totals.leads) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
          Analytics
        </h2>
        <p className="text-[12px] text-zinc-500">
          Lightweight sprint conversion metrics for {activeWorkspace.name}.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Active Cohort Leads
          </div>
          <div className="mt-1 text-[20px] font-semibold text-zinc-900 tabular-nums">
            {totals.leads}
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Sent Today
          </div>
          <div className="mt-1 text-[20px] font-semibold text-zinc-900 tabular-nums">
            {activeWorkspace.sentToday} / {activeWorkspace.dailySendCap}
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Reply Rate
          </div>
          <div className="mt-1 text-[20px] font-semibold text-emerald-700 tabular-nums">
            {replyRate}%
          </div>
        </div>
        <div className="bg-white border border-zinc-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-zinc-500">
            Meetings Booked
          </div>
          <div className="mt-1 text-[20px] font-semibold text-teal-700 tabular-nums">
            {totals.booked}{' '}
            <span className="text-[12px] font-normal text-zinc-400">
              ({bookRate}%)
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-lg p-4 text-[12px] text-zinc-500">
        Placeholder summary view — detailed touch-by-touch attribution will
        wire up once Supabase event logs are connected.
      </div>
    </div>
  );
}
