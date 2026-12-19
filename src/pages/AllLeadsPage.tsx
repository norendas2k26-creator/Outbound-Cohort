import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Papa from 'papaparse';
import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FolderInput,
  Link2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AddLeadModal } from '../components/AddLeadModal';
import { LeadDrawer } from '../components/LeadDrawer';
import { LinkedInSyncModal } from '../components/LinkedInSyncModal';
import { LEAD_STATUS_OPTIONS } from '../lib/leadStatuses';
import {
  getEffectiveLinkedInStatus,
  LINKEDIN_CONNECTION_STATUS_OPTIONS,
  type LinkedInConnectionStatus,
} from '../lib/linkedinConnections';
import { useWorkspace } from '../context/workspaceStore';
import { getLocalDateString } from '../lib/dateUtils';
import type { LeadStatus } from '../types/outbound';

function ensureHttps(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LI_SELECT_STYLES: Record<LinkedInConnectionStatus, string> = {
  not_sent: 'bg-white border-zinc-200 text-zinc-600',
  pending: 'bg-amber-50 border-amber-200 text-amber-800',
  accepted: 'bg-emerald-50 border-emerald-200 text-emerald-800',
};

export function AllLeadsPage() {
  const {
    activeWorkspace,
    cohorts,
    leads,
    leadsLoading,
    linkedinStatuses,
    setLinkedInStatus,
    bulkSetLinkedInStatus,
    updateLead,
    bulkUpdateLeads,
    bulkDeleteLeads,
  } = useWorkspace();

  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const cohortFilter = searchParams.get('cohort') ?? 'all';
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [liFilter, setLiFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCohortId, setBulkCohortId] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editingEmailLeadId, setEditingEmailLeadId] = useState<string | null>(
    null
  );
  const [editingEmailValue, setEditingEmailValue] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const startEditingEmail = (leadId: string, currentEmail: string) => {
    setActionError(null);
    setEditingEmailLeadId(leadId);
    setEditingEmailValue(currentEmail);
  };

  const cancelEditingEmail = () => {
    setEditingEmailLeadId(null);
    setEditingEmailValue('');
  };

  const commitEditingEmail = async (leadId: string, currentEmail: string) => {
    const trimmed = editingEmailValue.trim();
    if (trimmed && !EMAIL_PATTERN.test(trimmed)) {
      setActionError('Please enter a valid email address.');
      return;
    }
    if (trimmed === currentEmail.trim()) {
      cancelEditingEmail();
      return;
    }
    setSavingEmail(true);
    setActionError(null);
    const res = await updateLead(leadId, { email: trimmed });
    setSavingEmail(false);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    cancelEditingEmail();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => {
      if (cohortFilter !== 'all' && lead.cohortId !== cohortFilter) {
        return false;
      }
      if (statusFilter !== 'all' && lead.status !== statusFilter) {
        return false;
      }
      if (liFilter !== 'all') {
        const liStatus = getEffectiveLinkedInStatus(
          lead,
          linkedinStatuses[lead.id]
        );
        if (liStatus !== liFilter) return false;
      }
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        lead.company.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q)
      );
    });
  }, [leads, cohortFilter, statusFilter, liFilter, linkedinStatuses, query]);

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  const visibleIdSet = new Set(filtered.map((l) => l.id));
  const activeSelectedIds = selectedIds.filter((id) => visibleIdSet.has(id));
  const allVisibleSelected =
    filtered.length > 0 && activeSelectedIds.length === filtered.length;

  const effectiveBulkCohortId =
    bulkCohortId && cohorts.some((c) => c.id === bulkCohortId)
      ? bulkCohortId
      : cohorts[0]?.id ?? '';

  const drawerLead = drawerLeadId
    ? leads.find((l) => l.id === drawerLeadId) ?? null
    : null;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((l) => l.id));
    }
    setConfirmDelete(false);
  };

  const toggleRow = (leadId: string) => {
    setSelectedIds((prev) =>
      prev.includes(leadId)
        ? prev.filter((id) => id !== leadId)
        : [...prev, leadId]
    );
    setConfirmDelete(false);
  };

  const handleBulkMoveCohort = async () => {
    if (activeSelectedIds.length === 0 || !effectiveBulkCohortId) return;
    setActionError(null);
    const res = await bulkUpdateLeads(activeSelectedIds, {
      cohortId: effectiveBulkCohortId,
    });
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setSelectedIds([]);
  };

  const handleBulkArchive = async () => {
    if (activeSelectedIds.length === 0) return;
    setActionError(null);
    const res = await bulkUpdateLeads(activeSelectedIds, {
      status: 'archived',
      nextFollowupDate: null,
    });
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setSelectedIds([]);
  };

  const handleBulkDelete = async () => {
    if (activeSelectedIds.length === 0) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setActionError(null);
    const res = await bulkDeleteLeads(activeSelectedIds);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setSelectedIds([]);
    setConfirmDelete(false);
  };

  const handleExportCsv = () => {
    const rowsToExport =
      activeSelectedIds.length > 0
        ? filtered.filter((l) => activeSelectedIds.includes(l.id))
        : filtered;

    const csvPayload = rowsToExport.map((lead) => ({
      full_name: lead.fullName,
      company: lead.company,
      title: lead.title,
      email: lead.email,
      linkedin_url: lead.linkedinUrl,
      linkedin_connection: getEffectiveLinkedInStatus(
        lead,
        linkedinStatuses[lead.id]
      ),
      cohort: lead.cohortName,
      status: lead.status,
      signal_note: lead.signalNote,
      next_followup_date: lead.nextFollowupDate ?? '',
      touch1_at: lead.touch1At ?? '',
      touch2_at: lead.touch2At ?? '',
      touch3_at: lead.touch3At ?? '',
      notes: lead.notes,
    }));

    const csv = Papa.unparse(csvPayload);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeWorkspace.slug}-leads-${getLocalDateString()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Header + Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            All Leads
          </h2>
          <p className="text-[12px] text-zinc-500 tabular-nums">
            {filtered.length} of {leads.length} leads in {activeWorkspace.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
          >
            <Link2 className="w-3.5 h-3.5 text-sky-600" />
            <span>Sync LinkedIn CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-zinc-500" />
            <span>
              Export CSV
              {activeSelectedIds.length > 0
                ? ` (${activeSelectedIds.length})`
                : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Lead</span>
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, company, email..."
            className="w-full pl-8 pr-3 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
          />
        </div>

        <select
          aria-label="Filter by cohort"
          value={cohortFilter}
          onChange={(e) => {
            const val = e.target.value;
            const next = new URLSearchParams(searchParams);
            if (val === 'all') {
              next.delete('cohort');
            } else {
              next.set('cohort', val);
            }
            setSearchParams(next, { replace: true });
          }}
          className="px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
        >
          <option value="all">All Cohorts</option>
          {cohorts.map((cohort) => (
            <option key={cohort.id} value={cohort.id}>
              {cohort.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by LinkedIn connection"
          value={liFilter}
          onChange={(e) => setLiFilter(e.target.value)}
          className="px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
        >
          <option value="all">All LinkedIn</option>
          {LINKEDIN_CONNECTION_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              LI: {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Bulk Action Bar */}
      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {activeSelectedIds.length > 0 && (
        <div className="px-3 py-2 rounded-md bg-zinc-900 text-white flex flex-wrap items-center justify-between gap-3 text-[12px]">
          <span className="font-medium tabular-nums">
            {activeSelectedIds.length} selected
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {cohorts.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Target cohort for bulk move"
                  value={effectiveBulkCohortId}
                  onChange={(e) => setBulkCohortId(e.target.value)}
                  className="px-2 py-1 text-[11px] rounded bg-zinc-800 border border-zinc-700 text-white"
                >
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleBulkMoveCohort}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-medium"
                >
                  <FolderInput className="w-3 h-3" />
                  <span>Move to Cohort</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                setActionError(null);
                const res = await bulkSetLinkedInStatus(
                  activeSelectedIds,
                  'pending'
                );
                if (res.error) {
                  setActionError(res.error);
                  return;
                }
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-medium"
            >
              <Clock className="w-3 h-3 text-amber-300" />
              <span>LI Pending</span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setActionError(null);
                const res = await bulkSetLinkedInStatus(
                  activeSelectedIds,
                  'accepted'
                );
                if (res.error) {
                  setActionError(res.error);
                  return;
                }
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-medium"
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-300" />
              <span>LI Accepted</span>
            </button>

            <button
              type="button"
              onClick={handleBulkArchive}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-medium"
            >
              <Archive className="w-3 h-3" />
              <span>Archive</span>
            </button>

            <button
              type="button"
              onClick={handleBulkDelete}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                confirmDelete
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-zinc-800 hover:bg-rose-600 border border-zinc-700 text-rose-200 hover:text-white'
              }`}
            >
              <Trash2 className="w-3 h-3" />
              <span>
                {confirmDelete ? 'Confirm Delete' : 'Delete Selected'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* High-density table */}
      <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-2 px-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all visible leads"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                  />
                </th>
                <th className="py-2 px-3">Name</th>
                <th className="py-2 px-3">Title &amp; Company</th>
                <th className="py-2 px-3">Email</th>
                <th className="py-2 px-3">Cohort</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 px-3">LinkedIn</th>
                <th className="py-2 px-3">Next Follow-up</th>
                <th className="py-2 px-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[12px]">
              {leadsLoading && leads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-zinc-500">
                    Loading workspace leads...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-zinc-500">
                    No matching leads in {activeWorkspace.name}.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => {
                  const isSelected = activeSelectedIds.includes(lead.id);
                  const liStatus = getEffectiveLinkedInStatus(
                    lead,
                    linkedinStatuses[lead.id]
                  );
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setDrawerLeadId(lead.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-zinc-50'
                          : 'hover:bg-zinc-50/80'
                      }`}
                    >
                      <td
                        className="py-2 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.fullName}`}
                          checked={isSelected}
                          onChange={() => toggleRow(lead.id)}
                          className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                        />
                      </td>
                      <td className="py-2 px-3 font-medium text-zinc-900 whitespace-nowrap">
                        {lead.fullName}
                      </td>
                      <td className="py-2 px-3 text-zinc-700 max-w-[210px] truncate">
                        {[lead.title, lead.company].filter(Boolean).join(' @ ') ||
                          '—'}
                      </td>
                      <td
                        className="py-2 px-3 text-zinc-600 max-w-[220px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingEmailLeadId === lead.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="email"
                              autoFocus
                              disabled={savingEmail}
                              value={editingEmailValue}
                              onChange={(e) =>
                                setEditingEmailValue(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void commitEditingEmail(lead.id, lead.email);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelEditingEmail();
                                }
                              }}
                              placeholder="lead@company.com"
                              aria-label={`Edit email for ${lead.fullName}`}
                              className="w-40 px-1.5 py-0.5 text-[11px] bg-white border border-zinc-300 rounded text-zinc-900 focus:outline-none focus:border-zinc-500"
                            />
                            <button
                              type="button"
                              disabled={savingEmail}
                              onClick={() =>
                                void commitEditingEmail(lead.id, lead.email)
                              }
                              aria-label="Save email"
                              className="p-0.5 rounded hover:bg-emerald-50 text-emerald-700 disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={savingEmail}
                              onClick={cancelEditingEmail}
                              aria-label="Cancel email edit"
                              className="p-0.5 rounded hover:bg-zinc-100 text-zinc-500 disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              startEditingEmail(lead.id, lead.email)
                            }
                            title={
                              lead.email
                                ? `Click to edit ${lead.email}`
                                : 'Click to add email'
                            }
                            className="group inline-flex items-center gap-1 max-w-full text-left hover:text-zinc-900"
                          >
                            <span
                              className={`truncate ${
                                lead.email
                                  ? 'text-zinc-600 group-hover:text-zinc-900'
                                  : 'text-zinc-400 group-hover:text-zinc-700'
                              }`}
                            >
                              {lead.email || '+ Add email'}
                            </span>
                            <Pencil className="w-2.5 h-2.5 shrink-0 text-zinc-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                        )}
                      </td>
                      <td className="py-2 px-3 text-zinc-600 max-w-[170px] truncate">
                        {lead.cohortName}
                      </td>
                      <td
                        className="py-2 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Status for ${lead.fullName}`}
                          value={lead.status}
                          onChange={(e) => {
                            setActionError(null);
                            void updateLead(lead.id, {
                              status: e.target.value as LeadStatus,
                            }).then((res) => {
                              if (res.error) setActionError(res.error);
                            });
                          }}
                          className="px-2 py-1 text-[11px] font-medium bg-white border border-zinc-200 rounded focus:outline-none focus:border-zinc-400"
                        >
                          {LEAD_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td
                        className="py-2 px-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            aria-label={`LinkedIn status for ${lead.fullName}`}
                            value={liStatus}
                            onChange={(e) => {
                              setActionError(null);
                              void setLinkedInStatus(
                                lead.id,
                                e.target.value as LinkedInConnectionStatus
                              ).then((res) => {
                                if (res.error) setActionError(res.error);
                              });
                            }}
                            className={`px-2 py-1 text-[11px] font-medium border rounded focus:outline-none ${LI_SELECT_STYLES[liStatus]}`}
                          >
                            {LINKEDIN_CONNECTION_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          {lead.linkedinUrl && (
                            <a
                              href={ensureHttps(lead.linkedinUrl)}
                              target="_blank"
                              rel="noreferrer"
                              title="Open LinkedIn profile"
                              className="p-1 rounded hover:bg-zinc-100 text-sky-600"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-zinc-500 tabular-nums whitespace-nowrap">
                        {lead.nextFollowupDate ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-zinc-500 max-w-[180px] truncate">
                        {lead.notes || lead.signalNote || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {drawerLead && (
        <LeadDrawer
          key={drawerLead.id}
          lead={drawerLead}
          onClose={() => setDrawerLeadId(null)}
          onSave={updateLead}
        />
      )}

      <AddLeadModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
      />

      <LinkedInSyncModal
        open={syncModalOpen}
        workspaceName={activeWorkspace.name}
        leads={leads}
        linkedinStatuses={linkedinStatuses}
        onClose={() => setSyncModalOpen(false)}
        onApplyAccepted={(leadIds, connectedOnByLeadId) =>
          bulkSetLinkedInStatus(leadIds, 'accepted', { connectedOnByLeadId })
        }
      />
    </div>
  );
}
