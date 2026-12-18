import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import {
  LINKEDIN_SENT_INVITATIONS_URL,
  matchConnectionsAgainstLeads,
  parseLinkedInConnectionsCsvText,
  type LinkedInConnectionRecord,
  type LinkedInSyncPreview,
} from '../lib/linkedinConnections';
import type { Lead } from '../types/outbound';

interface LinkedInSyncModalProps {
  open: boolean;
  workspaceName: string;
  leads: Lead[];
  linkedinStatuses: Record<string, LinkedInConnectionRecord>;
  onClose: () => void;
  onApplyAccepted: (
    leadIds: string[],
    connectedOnByLeadId: Record<string, string>
  ) => Promise<{ error: string | null }>;
}

const MATCH_METHOD_LABELS = {
  url: 'LinkedIn URL',
  email: 'Email',
  name: 'Full Name',
} as const;

export function LinkedInSyncModal({
  open,
  workspaceName,
  leads,
  linkedinStatuses,
  onClose,
  onApplyAccepted,
}: LinkedInSyncModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [preview, setPreview] = useState<LinkedInSyncPreview | null>(null);
  const [applying, setApplying] = useState(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    setParseError(null);
    setAppliedCount(null);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setParseError(`"${file.name}" is not a .csv file. Upload LinkedIn's Connections.csv.`);
      return;
    }

    const text = await file.text();
    const parsed = parseLinkedInConnectionsCsvText(text);
    if (parsed.error) {
      setParseError(parsed.error);
      setPreview(null);
      return;
    }

    const matched = matchConnectionsAgainstLeads(
      parsed.connections,
      leads,
      linkedinStatuses
    );
    setFileName(file.name);
    setPreview(matched);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handleApply = async () => {
    if (!preview || preview.newlyAccepted.length === 0) return;
    setApplying(true);
    setParseError(null);

    const leadIds = preview.newlyAccepted.map((item) => item.lead.id);
    const connectedOnByLeadId: Record<string, string> = {};
    for (const item of preview.newlyAccepted) {
      if (item.connection.connectedOn) {
        connectedOnByLeadId[item.lead.id] = item.connection.connectedOn;
      }
    }

    const res = await onApplyAccepted(leadIds, connectedOnByLeadId);
    setApplying(false);

    if (res.error) {
      setParseError(res.error);
      return;
    }

    setAppliedCount(leadIds.length);
  };

  const resetModalState = () => {
    setFileName(null);
    setPreview(null);
    setParseError(null);
    setAppliedCount(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sync LinkedIn Connections"
        className="w-full max-w-2xl bg-white border border-zinc-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-zinc-900">
              Sync LinkedIn Connection Status
            </h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Upload LinkedIn&apos;s official <span className="font-mono">Connections.csv</span>{' '}
              export to auto-detect accepted invites in {workspaceName}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="px-3.5 py-2.5 rounded-md bg-zinc-50 border border-zinc-200/80 text-[11px] text-zinc-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Export path: <strong className="text-zinc-800">LinkedIn &rarr; Settings &amp; Privacy &rarr; Data privacy &rarr; Get a copy of your data &rarr; Connections</strong>
            </span>
            <a
              href={LINKEDIN_SENT_INVITATIONS_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium shrink-0"
            >
              <span>Open Sent Invites</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {parseError && (
            <div
              role="alert"
              className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
            >
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {appliedCount !== null && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-[12px] text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Marked <strong>{appliedCount}</strong>{' '}
                {appliedCount === 1 ? 'lead' : 'leads'} as LinkedIn{' '}
                <strong>Accepted</strong> (and promoted queued leads to{' '}
                <strong>Connected</strong>).
              </span>
            </div>
          )}

          {!preview ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`border border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-zinc-900 bg-zinc-50'
                  : 'border-zinc-300 hover:border-zinc-400'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="inline-flex flex-col items-center gap-2">
                <div className="w-9 h-9 rounded-md bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-700">
                  <Upload className="w-4 h-4" />
                </div>
                <div className="text-[13px] font-medium text-zinc-900">
                  Drop LinkedIn <span className="font-mono">Connections.csv</span> here, or click to browse
                </div>
                <div className="text-[11px] text-zinc-500">
                  Matches by LinkedIn URL, email, or exact full name · Runs locally in your browser
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-medium">
                    {fileName} ({preview.totalConnectionsInFile} connections)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                    {preview.newlyAccepted.length} newly accepted
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 font-medium">
                    {preview.alreadyAccepted.length} already accepted
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                    {preview.stillPending.length} still pending
                  </span>
                </div>

                <button
                  type="button"
                  onClick={resetModalState}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 underline"
                >
                  Choose another file
                </button>
              </div>

              {preview.newlyAccepted.length > 0 && (
                <div className="border border-zinc-200 rounded-md overflow-hidden">
                  <div className="px-3 py-2 bg-emerald-50/70 border-b border-zinc-200 text-[11px] font-semibold text-emerald-900">
                    Ready to Mark Accepted ({preview.newlyAccepted.length})
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-zinc-100 text-[12px]">
                    {preview.newlyAccepted.map((item) => (
                      <div
                        key={item.lead.id}
                        className="px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-900 truncate">
                            {item.lead.fullName}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {[item.lead.title, item.lead.company]
                              .filter(Boolean)
                              .join(' @ ') || item.lead.cohortName}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-[11px]">
                          {item.connection.connectedOn && (
                            <span className="text-zinc-500 tabular-nums">
                              {item.connection.connectedOn}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-700">
                            Matched by {MATCH_METHOD_LABELS[item.method]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {preview.stillPending.length > 0 && (
                <div className="border border-zinc-200 rounded-md overflow-hidden">
                  <div className="px-3 py-2 bg-amber-50/70 border-b border-zinc-200 flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>
                      Still Pending ({preview.stillPending.length} invited leads not yet in Connections.csv)
                    </span>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-zinc-100 text-[12px]">
                    {preview.stillPending.map((lead) => (
                      <div
                        key={lead.id}
                        className="px-3 py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-zinc-900">
                            {lead.fullName}
                          </span>
                          {lead.company && (
                            <span className="text-zinc-500"> · {lead.company}</span>
                          )}
                        </div>
                        {lead.linkedinUrl && (
                          <a
                            href={lead.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-sky-700 hover:underline shrink-0"
                          >
                            <Link2 className="w-3 h-3" />
                            <span>Check Profile</span>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {preview.newlyAccepted.length === 0 &&
                preview.stillPending.length === 0 && (
                  <div className="py-6 text-center text-[12px] text-zinc-500 border border-zinc-200 rounded-md">
                    No new pending or unaccepted lead matches found in this file.
                  </div>
                )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
          >
            Close
          </button>

          {preview && preview.newlyAccepted.length > 0 && appliedCount === null && (
            <button
              type="button"
              disabled={applying}
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium disabled:opacity-60"
            >
              {applying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                Mark {preview.newlyAccepted.length} as Accepted
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
