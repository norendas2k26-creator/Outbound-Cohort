import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/workspaceStore';
import type { Cohort, Lead } from '../types/outbound';

function computeTouchStats(cohortLeads: Lead[]) {
  const total = cohortLeads.length;
  if (total === 0) {
    return {
      total: 0,
      touch1Pct: 0,
      touch2Pct: 0,
      touch3Pct: 0,
      replies: 0,
      booked: 0,
    };
  }

  const t1Sent = cohortLeads.filter(
    (l) =>
      Boolean(l.touch1At) ||
      l.status === 'touch1_sent' ||
      l.status === 'touch2_sent' ||
      l.status === 'touch3_sent'
  ).length;
  const t2Sent = cohortLeads.filter(
    (l) =>
      Boolean(l.touch2At) ||
      l.status === 'touch2_sent' ||
      l.status === 'touch3_sent'
  ).length;
  const t3Sent = cohortLeads.filter(
    (l) => Boolean(l.touch3At) || l.status === 'touch3_sent'
  ).length;

  const replies = cohortLeads.filter(
    (l) =>
      l.status === 'replied_positive' ||
      l.status === 'replied_negative' ||
      l.status === 'booked'
  ).length;
  const booked = cohortLeads.filter((l) => l.status === 'booked').length;

  return {
    total,
    touch1Pct: Math.round((t1Sent / total) * 100),
    touch2Pct: Math.round((t2Sent / total) * 100),
    touch3Pct: Math.round((t3Sent / total) * 100),
    replies,
    booked,
  };
}

export function CohortsPage() {
  const navigate = useNavigate();
  const {
    activeWorkspace,
    cohorts,
    leads,
    createCohort,
    renameCohort,
    deleteCohort,
  } = useWorkspace();

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const leadsByCohort = useMemo(() => {
    const map = new Map<string, Lead[]>();
    for (const lead of leads) {
      if (!lead.cohortId) continue;
      const arr = map.get(lead.cohortId);
      if (arr) {
        arr.push(lead);
      } else {
        map.set(lead.cohortId, [lead]);
      }
    }
    return map;
  }, [leads]);

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setCreating(true);
    const res = await createCohort(newName, newTarget);
    setCreating(false);

    if (res.error) {
      setError(res.error);
      return;
    }
    setNewName('');
    setNewTarget('');
    setCreateOpen(false);
  };

  const handleStartRename = (cohort: Cohort) => {
    setEditingId(cohort.id);
    setEditName(cohort.name);
    setConfirmDeleteId(null);
    setError(null);
  };

  const handleSaveRename = async (cohortId: string) => {
    setError(null);
    const res = await renameCohort(cohortId, editName);
    if (res.error) {
      setError(res.error);
      return;
    }
    setEditingId(null);
  };

  const handleDelete = async (cohortId: string) => {
    if (confirmDeleteId !== cohortId) {
      setConfirmDeleteId(cohortId);
      return;
    }
    setError(null);
    const res = await deleteCohort(cohortId);
    if (res.error) {
      setError(res.error);
      return;
    }
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Cohorts
          </h2>
          <p className="text-[12px] text-zinc-500">
            Outbound batch sprints in {activeWorkspace.name}. Click any cohort
            to filter All Leads.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateOpen((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Cohort</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {createOpen && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-zinc-200 rounded-lg p-4 space-y-3"
        >
          <div className="text-[12px] font-semibold text-zinc-900">
            Create Cohort in {activeWorkspace.name}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cohort-name-input"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Cohort Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="cohort-name-input"
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Dec W4 — Seed AI Founders"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
            <div>
              <label
                htmlFor="cohort-target-input"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Target Description (Optional)
              </label>
              <input
                id="cohort-target-input"
                type="text"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                placeholder="e.g., 10-50 employees, US/EU"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Cohort</span>
            </button>
          </div>
        </form>
      )}

      {cohorts.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-lg p-10 text-center space-y-2">
          <Layers className="w-5 h-5 text-zinc-400 mx-auto" />
          <div className="text-[13px] font-medium text-zinc-800">
            No cohorts yet in {activeWorkspace.name}
          </div>
          <p className="text-[12px] text-zinc-500">
            Create your first cohort above or import a CSV to start a Touch 1–3
            sprint.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {cohorts.map((cohort) => {
            const cohortLeads = leadsByCohort.get(cohort.id) ?? [];
            const stats = computeTouchStats(cohortLeads);
            const isEditing = editingId === cohort.id;
            const isConfirmingDelete = confirmDeleteId === cohort.id;

            return (
              <div
                key={cohort.id}
                onClick={() => {
                  if (!isEditing) {
                    navigate(`/leads?cohort=${encodeURIComponent(cohort.id)}`);
                  }
                }}
                className="bg-white border border-zinc-200 hover:border-zinc-300 rounded-lg p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <div className="space-y-2">
                  {/* Top row: name + rename/delete */}
                  <div
                    className="flex items-start justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {isEditing ? (
                      <div className="flex-1 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editName}
                          autoFocus
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveRename(cohort.id);
                            }
                            if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          className="flex-1 px-2 py-1 text-[12px] bg-white border border-zinc-300 rounded focus:outline-none focus:border-zinc-500"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveRename(cohort.id)}
                          className="p-1 rounded bg-zinc-900 text-white hover:bg-zinc-800"
                          title="Save name"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1 rounded border border-zinc-200 text-zinc-500 hover:bg-zinc-100"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() =>
                            navigate(
                              `/leads?cohort=${encodeURIComponent(cohort.id)}`
                            )
                          }
                        >
                          <h3 className="text-[13px] font-semibold text-zinc-900 truncate">
                            {cohort.name}
                          </h3>
                          <div className="text-[11px] text-zinc-400 tabular-nums">
                            Created {cohort.createdAt}
                            {cohort.targetDescription
                              ? ` · ${cohort.targetDescription}`
                              : ''}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartRename(cohort)}
                            className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700"
                            title="Rename cohort"
                            aria-label={`Rename ${cohort.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(cohort.id)}
                            className={`px-1.5 py-1 rounded text-[11px] font-medium transition-colors ${
                              isConfirmingDelete
                                ? 'bg-rose-600 text-white hover:bg-rose-500'
                                : 'text-zinc-400 hover:text-rose-600 hover:bg-rose-50'
                            }`}
                            title="Delete cohort"
                            aria-label={`Delete ${cohort.name}`}
                          >
                            {isConfirmingDelete ? (
                              'Confirm?'
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Touch 1–3 completion bars */}
                  <div className="space-y-1.5 pt-1">
                    {[
                      { label: 'Touch 1', pct: stats.touch1Pct },
                      { label: 'Touch 2', pct: stats.touch2Pct },
                      { label: 'Touch 3', pct: stats.touch3Pct },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center gap-2 text-[11px] tabular-nums"
                      >
                        <span className="w-12 text-zinc-500">{row.label}</span>
                        <div className="flex-1 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-zinc-800 rounded-full"
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-zinc-700 font-medium">
                          {row.pct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom metrics + Filter link */}
                <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between text-[11px] tabular-nums">
                  <div className="flex items-center gap-3">
                    <span>
                      <strong className="text-zinc-900 font-semibold">
                        {stats.total}
                      </strong>{' '}
                      <span className="text-zinc-500">leads</span>
                    </span>
                    <span>
                      <strong className="text-emerald-700 font-semibold">
                        {stats.replies}
                      </strong>{' '}
                      <span className="text-zinc-500">replies</span>
                    </span>
                    <span>
                      <strong className="text-teal-700 font-semibold">
                        {stats.booked}
                      </strong>{' '}
                      <span className="text-zinc-500">booked</span>
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 text-zinc-500 font-medium">
                    <span>View</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
