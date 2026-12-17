import type { LeadStatus } from '../types/outbound';

const STATUS_LABELS: Record<LeadStatus, string> = {
  queued: 'Queued',
  connected: 'Connected',
  touch1_sent: 'Touch 1 Sent',
  touch2_sent: 'Touch 2 Sent',
  touch3_sent: 'Touch 3 Sent',
  replied_positive: 'Positive Reply',
  replied_negative: 'Not Interested',
  booked: 'Booked',
  archived: 'Archived',
};

const STATUS_STYLES: Record<LeadStatus, string> = {
  queued: 'bg-blue-50 text-blue-700 border-blue-200',
  connected: 'bg-sky-50 text-sky-700 border-sky-200',
  touch1_sent: 'bg-amber-50 text-amber-700 border-amber-200',
  touch2_sent: 'bg-violet-50 text-violet-700 border-violet-200',
  touch3_sent: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  replied_positive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  replied_negative: 'bg-rose-50 text-rose-700 border-rose-200',
  booked: 'bg-teal-50 text-teal-700 border-teal-200',
  archived: 'bg-zinc-100 text-zinc-500 border-zinc-200',
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
