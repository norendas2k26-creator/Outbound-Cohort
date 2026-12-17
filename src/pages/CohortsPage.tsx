import { Layers } from 'lucide-react';
import { useWorkspace } from '../lib/workspaceContext';

export function CohortsPage() {
  const { activeWorkspace, cohorts } = useWorkspace();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Cohorts
          </h2>
          <p className="text-[12px] text-zinc-500">
            Outbound batch sprints running in {activeWorkspace.name}.
          </p>
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              <th className="py-2 px-3">Cohort Name</th>
              <th className="py-2 px-3">Created</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3 text-right">Leads</th>
              <th className="py-2 px-3 text-right">Touch 1</th>
              <th className="py-2 px-3 text-right">Touch 2</th>
              <th className="py-2 px-3 text-right">Touch 3</th>
              <th className="py-2 px-3 text-right">Replied</th>
              <th className="py-2 px-3 text-right">Booked</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-[12px] tabular-nums">
            {cohorts.map((cohort) => (
              <tr key={cohort.id} className="hover:bg-zinc-50/80">
                <td className="py-2.5 px-3 font-medium text-zinc-900 flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span>{cohort.name}</span>
                </td>
                <td className="py-2.5 px-3 text-zinc-500">{cohort.createdAt}</td>
                <td className="py-2.5 px-3">
                  <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border bg-emerald-50 text-emerald-700 border-emerald-200 capitalize">
                    {cohort.status}
                  </span>
                </td>
                <td className="py-2.5 px-3 text-right font-medium text-zinc-900">
                  {cohort.totalLeads}
                </td>
                <td className="py-2.5 px-3 text-right text-zinc-600">
                  {cohort.touch1Count}
                </td>
                <td className="py-2.5 px-3 text-right text-zinc-600">
                  {cohort.touch2Count}
                </td>
                <td className="py-2.5 px-3 text-right text-zinc-600">
                  {cohort.touch3Count}
                </td>
                <td className="py-2.5 px-3 text-right text-emerald-700 font-medium">
                  {cohort.repliedCount}
                </td>
                <td className="py-2.5 px-3 text-right text-teal-700 font-medium">
                  {cohort.bookedCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
