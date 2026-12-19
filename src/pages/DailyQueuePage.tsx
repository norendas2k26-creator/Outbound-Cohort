import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  Mail,
  MoreHorizontal,
  Send,
  Sparkles,
} from 'lucide-react';
import { SendTouchModal } from '../components/SendTouchModal';
import { StatusBadge } from '../components/StatusBadges';
import { useAuth } from '../context/authStore';
import { useWorkspace } from '../context/workspaceStore';
import { addDaysToLocalDate, getLocalDateString } from '../lib/dateUtils';
import {
  getEffectiveLinkedInStatus,
  type LinkedInConnectionStatus,
} from '../lib/linkedinConnections';
import type { Lead } from '../types/outbound';

type QueueTab = 'touch1' | 'touch2' | 'touch3';

function ensureHttps(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function OutcomeMenu({
  lead,
  onOutcome,
}: {
  lead: Lead;
  onOutcome: (
    lead: Lead,
    action: 'positive' | 'negative' | 'booked' | 'snooze'
  ) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors"
        aria-expanded={open}
        aria-label={`Outcome menu for ${lead.fullName}`}
      >
        <MoreHorizontal className="w-3.5 h-3.5 text-zinc-500" />
        <span>Outcome</span>
        <ChevronDown className="w-3 h-3 text-zinc-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-44 bg-white border border-zinc-200 rounded-md shadow-lg py-1 z-30">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOutcome(lead, 'positive');
            }}
            className="w-full px-3 py-1.5 text-left text-[12px] text-emerald-700 hover:bg-emerald-50/70 font-medium"
          >
            Positive Reply
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOutcome(lead, 'booked');
            }}
            className="w-full px-3 py-1.5 text-left text-[12px] text-teal-700 hover:bg-teal-50/70 font-medium"
          >
            Booked Meeting
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOutcome(lead, 'negative');
            }}
            className="w-full px-3 py-1.5 text-left text-[12px] text-rose-600 hover:bg-rose-50/70"
          >
            Not Interested
          </button>
          <div className="my-1 border-t border-zinc-100" />
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOutcome(lead, 'snooze');
            }}
            className="w-full px-3 py-1.5 text-left text-[12px] text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span>Snooze +2d</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function DailyQueuePage() {
  const { profile, user } = useAuth();
  const {
    activeWorkspace,
    cadence,
    touchTemplates,
    zohoRegion,
    linkedinStatuses,
    setLinkedInStatus,
    leads,
    leadsLoading,
    updateLead,
  } = useWorkspace();
  const [activeTab, setActiveTab] = useState<QueueTab>('touch1');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [composingLeadId, setComposingLeadId] = useState<string | null>(null);

  const composingLead = useMemo(
    () =>
      composingLeadId
        ? leads.find((l) => l.id === composingLeadId) ?? null
        : null,
    [composingLeadId, leads]
  );

  const today = getLocalDateString();

  const buckets = useMemo(() => {
    const touch1 = leads.filter(
      (lead) =>
        (lead.status === 'queued' || lead.status === 'connected') &&
        (!lead.nextFollowupDate || lead.nextFollowupDate <= today)
    );
    const touch2 = leads.filter(
      (lead) =>
        lead.status === 'touch1_sent' &&
        Boolean(lead.nextFollowupDate) &&
        lead.nextFollowupDate! <= today
    );
    const touch3 = leads.filter(
      (lead) =>
        lead.status === 'touch2_sent' &&
        Boolean(lead.nextFollowupDate) &&
        lead.nextFollowupDate! <= today
    );
    return { touch1, touch2, touch3 };
  }, [leads, today]);

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  const currentLeads =
    activeTab === 'touch1'
      ? buckets.touch1
      : activeTab === 'touch2'
        ? buckets.touch2
        : buckets.touch3;

  const cap = activeWorkspace.dailySendCap;
  const sentToday = activeWorkspace.sentToday;
  const capPct = cap > 0 ? Math.min(100, Math.round((sentToday / cap) * 100)) : 0;
  const barColor =
    capPct >= 100
      ? 'bg-rose-500'
      : capPct >= 80
        ? 'bg-amber-500'
        : 'bg-zinc-900';

  const handleCopyEmail = async (lead: Lead) => {
    if (!lead.email) return;
    try {
      await navigator.clipboard.writeText(lead.email);
      setCopiedId(lead.id);
      setTimeout(() => {
        setCopiedId((current) => (current === lead.id ? null : current));
      }, 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleMarkTouchSent = async (
    lead: Lead,
    updatedEmail?: string
  ): Promise<boolean> => {
    setActionError(null);
    const nowIso = new Date().toISOString();
    const emailPatch = updatedEmail ? { email: updatedEmail } : {};

    if (activeTab === 'touch1') {
      const { error } = await updateLead(lead.id, {
        ...emailPatch,
        status: 'touch1_sent',
        touch1At: nowIso,
        nextFollowupDate: addDaysToLocalDate(cadence.touch1ToTouch2Days),
      });
      if (error) {
        setActionError(error);
        return false;
      }
      return true;
    }

    if (activeTab === 'touch2') {
      const { error } = await updateLead(lead.id, {
        ...emailPatch,
        status: 'touch2_sent',
        touch2At: nowIso,
        nextFollowupDate: addDaysToLocalDate(cadence.touch2ToTouch3Days),
      });
      if (error) {
        setActionError(error);
        return false;
      }
      return true;
    }

    const { error } = await updateLead(lead.id, {
      ...emailPatch,
      status: 'touch3_sent',
      touch3At: nowIso,
      nextFollowupDate: null,
    });
    if (error) {
      setActionError(error);
      return false;
    }
    return true;
  };

  const handleOutcome = async (
    lead: Lead,
    action: 'positive' | 'negative' | 'booked' | 'snooze'
  ) => {
    setActionError(null);
    if (action === 'positive') {
      const { error } = await updateLead(lead.id, {
        status: 'replied_positive',
        nextFollowupDate: null,
      });
      if (error) setActionError(error);
      return;
    }
    if (action === 'negative') {
      const { error } = await updateLead(lead.id, {
        status: 'replied_negative',
        nextFollowupDate: null,
      });
      if (error) setActionError(error);
      return;
    }
    if (action === 'booked') {
      const { error } = await updateLead(lead.id, {
        status: 'booked',
        nextFollowupDate: null,
      });
      if (error) setActionError(error);
      return;
    }
    const { error } = await updateLead(lead.id, {
      nextFollowupDate: addDaysToLocalDate(2),
    });
    if (error) setActionError(error);
  };

  const touchButtonLabel =
    activeTab === 'touch1'
      ? 'Mark Touch 1 Sent'
      : activeTab === 'touch2'
        ? 'Mark Touch 2 Sent'
        : 'Mark Touch 3 Sent';

  const tabs: ReadonlyArray<{ id: QueueTab; label: string; count: number }> = [
    { id: 'touch1', label: 'Touch 1 Due', count: buckets.touch1.length },
    { id: 'touch2', label: 'Touch 2 Due', count: buckets.touch2.length },
    { id: 'touch3', label: 'Touch 3 Due', count: buckets.touch3.length },
  ];

  return (
    <div className="space-y-4">
      {/* Header + Live Daily Send Cap Progress Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-zinc-200 rounded-lg px-4 py-3">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Daily Queue
          </h2>
          <p className="text-[12px] text-zinc-500">
            Actionable Touch 1–3 follow-up sprint due today or overdue in{' '}
            {activeWorkspace.name}.
          </p>
        </div>

        <div className="w-full sm:w-64 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-medium tabular-nums">
            <span className="text-zinc-600">Daily Send Cap</span>
            <span className="text-zinc-900">
              {sentToday} / {cap} touches today
            </span>
          </div>
          <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${barColor}`}
              style={{ width: `${capPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 3 Crisp Tabs */}
      <div className="flex items-center justify-between gap-4 border-b border-zinc-200">
        <div className="flex items-center gap-1" role="tablist">
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 text-[12px] font-medium border-b-2 -mb-px flex items-center gap-2 transition-colors ${
                  selected
                    ? 'border-zinc-900 text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 text-[10px] rounded-full tabular-nums ${
                    selected
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-[11px] text-zinc-400 tabular-nums hidden sm:flex">
          <Link
            to="/settings"
            className="text-zinc-500 hover:text-zinc-900 underline underline-offset-2"
          >
            Edit Touch 1–3 Templates
          </Link>
          <span>·</span>
          <span>Due &le; {today}</span>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Actionable Lead Cards / Rows */}
      <div className="bg-white border border-zinc-200 rounded-lg divide-y divide-zinc-100">
        {leadsLoading && leads.length === 0 ? (
          <div className="py-10 text-center text-[12px] text-zinc-500">
            Loading workspace queue...
          </div>
        ) : currentLeads.length === 0 ? (
          <div className="py-12 text-center">
            <div className="inline-flex flex-col items-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <span className="text-[13px] font-medium text-zinc-800">
                No leads due in this tab
              </span>
              <span className="text-[11px] text-zinc-400">
                You’re caught up for {activeWorkspace.name}.
              </span>
            </div>
          </div>
        ) : (
          currentLeads.map((lead) => {
            const roleCompany = [lead.title, lead.company]
              .filter(Boolean)
              .join(' @ ');
            const isOverdue =
              Boolean(lead.nextFollowupDate) && lead.nextFollowupDate! < today;
            const liStatus = getEffectiveLinkedInStatus(
              lead,
              linkedinStatuses[lead.id]
            );
            const nextLiStatus: LinkedInConnectionStatus =
              liStatus === 'not_sent'
                ? 'pending'
                : liStatus === 'pending'
                  ? 'accepted'
                  : 'not_sent';

            return (
              <div
                key={lead.id}
                className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-zinc-50/70 transition-colors"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-zinc-900">
                      {lead.fullName}
                    </span>
                    {roleCompany && (
                      <span className="text-[12px] text-zinc-600">
                        {roleCompany}
                      </span>
                    )}
                    <StatusBadge status={lead.status} />
                    {(lead.linkedinUrl || liStatus !== 'not_sent') && (
                      <button
                        type="button"
                        onClick={() => void setLinkedInStatus(lead.id, nextLiStatus)}
                        title="Click to cycle LinkedIn invite status (Not Sent -> Pending -> Accepted)"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium rounded border transition-colors ${
                          liStatus === 'accepted'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70'
                            : liStatus === 'pending'
                              ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100/70'
                              : 'bg-white text-zinc-500 border-zinc-200 hover:bg-zinc-50'
                        }`}
                      >
                        <Link2 className="w-2.5 h-2.5" />
                        <span>
                          {liStatus === 'accepted'
                            ? 'LI Accepted'
                            : liStatus === 'pending'
                              ? 'LI Pending'
                              : 'LI Not Sent'}
                        </span>
                      </button>
                    )}
                    <span className="text-[11px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 truncate max-w-[200px]">
                      {lead.cohortName}
                    </span>
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-rose-600 font-medium tabular-nums">
                        <Calendar className="w-3 h-3" />
                        Overdue ({lead.nextFollowupDate})
                      </span>
                    )}
                  </div>

                  {lead.signalNote && (
                    <div className="flex items-start gap-1.5 text-[12px] text-zinc-600">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                      <span>{lead.signalNote}</span>
                    </div>
                  )}
                </div>

                {/* Quick links + Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {lead.linkedinUrl && (
                    <a
                      href={ensureHttps(lead.linkedinUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors"
                      title={lead.linkedinUrl}
                    >
                      <Link2 className="w-3 h-3 text-sky-600" />
                      <span>LinkedIn</span>
                      <ExternalLink className="w-2.5 h-2.5 text-zinc-400" />
                    </a>
                  )}

                  {lead.email ? (
                    <button
                      type="button"
                      onClick={() => handleCopyEmail(lead)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 transition-colors"
                      title={`Copy ${lead.email}`}
                    >
                      {copiedId === lead.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-zinc-400" />
                          <span className="max-w-[140px] truncate">
                            {lead.email}
                          </span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setComposingLeadId(lead.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dashed border-zinc-300 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-500 hover:text-zinc-800 transition-colors"
                      title="Add email address"
                    >
                      <span>+ Add email</span>
                    </button>
                  )}

                  <OutcomeMenu lead={lead} onOutcome={handleOutcome} />

                  <button
                    type="button"
                    onClick={() => setComposingLeadId(lead.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-[11px] font-medium transition-colors"
                  >
                    <Mail className="w-3 h-3 text-zinc-600" />
                    <span>Compose</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleMarkTouchSent(lead)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-medium transition-colors"
                  >
                    <Send className="w-3 h-3" />
                    <span>{touchButtonLabel}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {composingLead && (
        <SendTouchModal
          lead={composingLead}
          touchStep={activeTab}
          template={touchTemplates[activeTab]}
          senderName={
            profile?.full_name ||
            (user?.user_metadata?.full_name as string | undefined) ||
            activeWorkspace.name
          }
          zohoRegion={zohoRegion}
          onClose={() => setComposingLeadId(null)}
          onSaveEmail={(leadId, email) => updateLead(leadId, { email })}
          onMarkSent={handleMarkTouchSent}
        />
      )}
    </div>
  );
}
