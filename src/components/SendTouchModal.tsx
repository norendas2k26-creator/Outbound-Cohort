import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildMailtoUrl,
  getZohoWebmailUrl,
  renderTouchTemplate,
  type TouchEmailTemplate,
  type TouchStep,
  type ZohoRegion,
} from '../lib/emailTemplates';
import type { Lead } from '../types/outbound';

interface SendTouchModalProps {
  lead: Lead;
  touchStep: TouchStep;
  template: TouchEmailTemplate;
  senderName: string;
  zohoRegion: ZohoRegion;
  onClose: () => void;
  onSaveEmail?: (leadId: string, email: string) => Promise<{ error: string | null }>;
  onMarkSent: (lead: Lead, updatedEmail?: string) => Promise<boolean>;
}

const TOUCH_LABELS: Record<TouchStep, string> = {
  touch1: 'Touch 1',
  touch2: 'Touch 2',
  touch3: 'Touch 3',
};

export function SendTouchModal({
  lead,
  touchStep,
  template,
  senderName,
  zohoRegion,
  onClose,
  onSaveEmail,
  onMarkSent,
}: SendTouchModalProps) {
  const initialDraft = useMemo(
    () => renderTouchTemplate(template, lead, senderName),
    [template, lead, senderName]
  );

  const [toEmail, setToEmail] = useState(lead.email);
  const [subject, setSubject] = useState(initialDraft.subject);
  const [body, setBody] = useState(initialDraft.body);
  const [copiedField, setCopiedField] = useState<'subject' | 'body' | 'all' | null>(
    null
  );
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailSavedNotice, setEmailSavedNotice] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  const touchLabel = TOUCH_LABELS[touchStep];
  const trimmedTo = toEmail.trim();
  const emailChanged = trimmedTo !== lead.email.trim();
  const mailtoUrl = trimmedTo ? buildMailtoUrl(trimmedTo, subject, body) : '';
  const zohoUrl = getZohoWebmailUrl(zohoRegion);

  const handleSaveEmail = async () => {
    if (!onSaveEmail) return;
    if (trimmedTo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedTo)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    setSavingEmail(true);
    setEmailError(null);
    setEmailSavedNotice(false);
    const res = await onSaveEmail(lead.id, trimmedTo);
    setSavingEmail(false);
    if (res.error) {
      setEmailError(res.error);
      return;
    }
    setEmailSavedNotice(true);
    setTimeout(() => setEmailSavedNotice(false), 1600);
  };

  const handleCopy = async (kind: 'subject' | 'body' | 'all') => {
    const text =
      kind === 'subject'
        ? subject
        : kind === 'body'
          ? body
          : `To: ${trimmedTo}\nSubject: ${subject}\n\n${body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(kind);
      setTimeout(() => {
        setCopiedField((current) => (current === kind ? null : current));
      }, 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleResetDraft = () => {
    setSubject(initialDraft.subject);
    setBody(initialDraft.body);
  };

  const handleMarkSent = async () => {
    setMarking(true);
    const updatedEmail =
      trimmedTo && trimmedTo !== lead.email.trim() ? trimmedTo : undefined;
    const ok = await onMarkSent(lead, updatedEmail);
    setMarking(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Compose ${touchLabel} email for ${lead.fullName}`}
        className="w-full max-w-xl bg-white border border-zinc-200 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-zinc-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-zinc-900 text-white">
                {touchLabel}
              </span>
              <h3 className="text-[14px] font-semibold text-zinc-900 truncate">
                Compose Email to {lead.fullName}
              </h3>
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
              {[lead.title, lead.company].filter(Boolean).join(' @ ') ||
                lead.cohortName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600"
            aria-label="Close compose modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 overflow-y-auto">
          {lead.signalNote && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-md bg-amber-50/70 border border-amber-200/80 text-[12px] text-amber-900">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <span className="font-medium">Signal:</span> {lead.signalNote}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="compose-to"
                className="block text-[11px] font-medium text-zinc-600"
              >
                To (Recipient Email)
              </label>
              {onSaveEmail && emailChanged ? (
                <button
                  type="button"
                  disabled={savingEmail}
                  onClick={() => void handleSaveEmail()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 hover:text-zinc-950 disabled:opacity-50"
                >
                  {savingEmail && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>Save to lead</span>
                </button>
              ) : (
                emailSavedNotice && (
                  <span className="text-[11px] font-medium text-emerald-700">
                    Saved to lead
                  </span>
                )
              )}
            </div>
            <input
              id="compose-to"
              type="email"
              value={toEmail}
              onChange={(e) => {
                setToEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              placeholder="lead@company.com"
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-400"
            />
            {emailError && (
              <p className="mt-1 text-[11px] text-rose-600">{emailError}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="compose-subject"
                className="block text-[11px] font-medium text-zinc-600"
              >
                Subject
              </label>
              <button
                type="button"
                onClick={() => handleCopy('subject')}
                className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900"
              >
                {copiedField === 'subject' ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Subject</span>
                  </>
                )}
              </button>
            </div>
            <input
              id="compose-subject"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="compose-body"
                className="block text-[11px] font-medium text-zinc-600"
              >
                Message Body
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleResetDraft}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('body')}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-900"
                >
                  {copiedField === 'body' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied Body</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy Body</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <textarea
              id="compose-body"
              rows={7}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-2.5 py-2 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 leading-relaxed focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="px-3 py-2 rounded-md bg-zinc-50 border border-zinc-200/80 text-[11px] text-zinc-600 leading-relaxed">
            <span className="font-medium text-zinc-800">Zoho Mail Free tip:</span>{' '}
            In Zoho Webmail, enable{' '}
            <span className="font-medium text-zinc-800">
              Settings &rarr; System &rarr; Mail To Handlers
            </span>{' '}
            so <span className="font-medium">Open in Zoho / Mail App</span> opens
            a pre-filled compose tab. Or click{' '}
            <span className="font-medium">Copy Body</span> and paste in{' '}
            <a
              href={zohoUrl}
              target="_blank"
              rel="noreferrer"
              className="underline text-zinc-800 hover:text-zinc-950"
            >
              Zoho Webmail
            </a>
            .
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {mailtoUrl ? (
              <a
                href={mailtoUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-800 transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-zinc-600" />
                <span>Open in Zoho / Mail App</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-200 bg-white text-[12px] font-medium text-zinc-400 opacity-60 cursor-not-allowed"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Enter email to open</span>
              </button>
            )}

            <a
              href={zohoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 transition-colors"
            >
              <span>Zoho Webmail</span>
              <ExternalLink className="w-3 h-3 text-zinc-400" />
            </a>
          </div>

          <button
            type="button"
            disabled={marking}
            onClick={handleMarkSent}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium transition-colors disabled:opacity-60"
          >
            {marking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Mark {touchLabel} Sent</span>
          </button>
        </div>
      </div>
    </div>
  );
}
