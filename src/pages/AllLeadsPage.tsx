import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { StatusBadge, TouchBadge } from '../components/StatusBadges';
import { useWorkspace } from '../lib/workspaceContext';

export function AllLeadsPage() {
  const { activeWorkspace, leads } = useWorkspace();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (l) =>
        l.fullName.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.cohortName.toLowerCase().includes(q)
    );
  }, [leads, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            All Leads
          </h2>
          <p className="text-[12px] text-zinc-500">
            {leads.length} leads isolated to {activeWorkspace.name}.
          </p>
        </div>

        <div className="relative w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter name, company, email..."
            className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
          />
        </div>
      </div>

      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              <th className="py-2 px-3">Name</th>
              <th className="py-2 px-3">Email</th>
              <th className="py-2 px-3">Company</th>
              <th className="py-2 px-3">Cohort</th>
              <th className="py-2 px-3">Stage</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 px-3">Next Due</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-[12px]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-zinc-500">
                  No matching leads in this workspace.
                </td>
              </tr>
            ) : (
              filtered.map((lead) => (
                <tr key={lead.id} className="hover:bg-zinc-50/80">
                  <td className="py-2 px-3 font-medium text-zinc-900">
                    {lead.fullName}
                  </td>
                  <td className="py-2 px-3 text-zinc-600">{lead.email}</td>
                  <td className="py-2 px-3 text-zinc-700">
                    {lead.company}{' '}
                    <span className="text-zinc-400">· {lead.role}</span>
                  </td>
                  <td className="py-2 px-3 text-zinc-600 max-w-[190px] truncate">
                    {lead.cohortName}
                  </td>
                  <td className="py-2 px-3">
                    <TouchBadge stage={lead.currentTouch} />
                  </td>
                  <td className="py-2 px-3">
                    <StatusBadge status={lead.status} />
                  </td>
                  <td className="py-2 px-3 text-zinc-500 tabular-nums">
                    {lead.nextDueDate}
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
