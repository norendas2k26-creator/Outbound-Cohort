import { useState, type FormEvent } from 'react';
import { ExternalLink, Link2, Loader2, X } from 'lucide-react';
import { useWorkspace, type LeadPatch } from '../context/workspaceStore';
import {
  getEffectiveLinkedInStatus,
  LINKEDIN_CONNECTION_STATUS_OPTIONS,
  LINKEDIN_SENT_INVITATIONS_URL,
  type LinkedInConnectionStatus,
} from '../lib/linkedinConnections';
import type { Lead, LeadStatus } from '../types/outbound';
import { LEAD_STATUS_OPTIONS } from '../lib/leadStatuses';

interface LeadDrawerProps {
  lead: Lead;
  onClose: () => void;
  onSave: (leadId: string, patch: LeadPatch) => Promise<{ error: string | null }>;
}

function ensureHttps(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function LeadDrawer({ lead, onClose, onSave }: LeadDrawerProps) {
  const { linkedinStatuses, setLinkedInStatus } = useWorkspace();
  const [email, setEmail] = useState(lead.email);
  const [status, setStatus] = useState<LeadStatus>(lead.status);
  const [nextFollowupDate, setNextFollowupDate] = useState(
    lead.nextFollowupDate ?? ''
  );
  const [signalNote, setSignalNote] = useState(lead.signalNote);
  const [notes, setNotes] = useState(lead.notes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const liRecord = linkedinStatuses[lead.id];
  const liStatus = getEffectiveLinkedInStatus(lead, liRecord);

  const handleLinkedInStatusChange = async (next: LinkedInConnectionStatus) => {
    setError(null);
    const res = await setLinkedInStatus(lead.id, next);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (next === 'accepted' && status === 'queued') {
      setStatus('connected');
    } else if (next !== 'accepted' && status === 'connected') {
      setStatus('queued');
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);

    const res = await onSave(lead.id, {
      email: email.trim(),
      status,
      nextFollowupDate: nextFollowupDate || null,
      signalNote,
      notes,
    });

    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-zinc-900/25">
      <div
        className="w-full max-w-md h-full bg-white border-l border-zinc-200 shadow-xl flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-label={`Lead details for ${lead.fullName}`}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-zinc-900 truncate">
              {lead.fullName}
            </h3>
            <p className="text-[12px] text-zinc-500 truncate">
              {[lead.title, lead.company].filter(Boolean).join(' @ ') ||
                'No title or company'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          <div className="bg-zinc-50 border border-zinc-200/80 rounded-md p-3 space-y-1.5 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Cohort</span>
              <span className="font-medium text-zinc-800 truncate">
                {lead.cohortName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="drawer-email" className="text-zinc-500 shrink-0">
                Email
              </label>
              <input
                id="drawer-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lead@company.com"
                className="w-56 max-w-full px-2 py-1 text-[12px] text-zinc-800 bg-white border border-zinc-200 rounded focus:outline-none focus:border-zinc-400"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">LinkedIn</span>
              <div className="flex items-center gap-2.5">
                {lead.linkedinUrl ? (
                  <a
                    href={ensureHttps(lead.linkedinUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-sky-700 hover:underline"
                  >
                    <Link2 className="w-3 h-3" />
                    <span>Open Profile</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
                <a
                  href={LINKEDIN_SENT_INVITATIONS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-zinc-600 hover:text-zinc-900 hover:underline"
                >
                  <span>Sent Invites</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-zinc-500">Connection Request</span>
              <select
                aria-label="LinkedIn connection request status"
                value={liStatus}
                onChange={(e) =>
                  void handleLinkedInStatusChange(
                    e.target.value as LinkedInConnectionStatus
                  )
                }
                className="px-2 py-1 text-[11px] font-medium bg-white border border-zinc-200 rounded focus:outline-none focus:border-zinc-400"
              >
                {LINKEDIN_CONNECTION_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-1.5 mt-1.5 border-t border-zinc-200/70 grid grid-cols-3 gap-2 text-[11px] tabular-nums">
              <div>
                <div className="text-zinc-400">Touch 1</div>
                <div className="text-zinc-700">
                  {lead.touch1At ? lead.touch1At.slice(0, 10) : '—'}
                </div>
              </div>
              <div>
                <div className="text-zinc-400">Touch 2</div>
                <div className="text-zinc-700">
                  {lead.touch2At ? lead.touch2At.slice(0, 10) : '—'}
                </div>
              </div>
              <div>
                <div className="text-zinc-400">Touch 3</div>
                <div className="text-zinc-700">
                  {lead.touch3At ? lead.touch3At.slice(0, 10) : '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="drawer-status"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Status
              </label>
              <select
                id="drawer-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as LeadStatus)}
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              >
                {LEAD_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="drawer-followup"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Next Follow-up Date
              </label>
              <input
                id="drawer-followup"
                type="date"
                value={nextFollowupDate}
                onChange={(e) => setNextFollowupDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md tabular-nums focus:outline-none focus:border-zinc-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="drawer-signal"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Signal Note
            </label>
            <textarea
              id="drawer-signal"
              rows={2}
              value={signalNote}
              onChange={(e) => setSignalNote(e.target.value)}
              placeholder="Personalization hook or buying signal..."
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="drawer-notes"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Notes
            </label>
            <textarea
              id="drawer-notes"
              rows={5}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Call notes, reply summary, objections..."
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          {error && (
            <div className="px-2.5 py-2 rounded bg-rose-50 border border-rose-200 text-[12px] text-rose-700">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-zinc-100 flex items-center justify-between">
            <span className="text-[11px] text-emerald-700 font-medium">
              {savedNotice ? 'Changes saved' : ''}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
