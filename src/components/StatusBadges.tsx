import type { LeadStatus, TouchStage } from '../types/outbound';

const TOUCH_LABELS: Record<TouchStage, string> = {
  touch_1: 'Touch 1',
  touch_2: 'Touch 2',
  touch_3: 'Touch 3',
  completed: 'Done',
};

const TOUCH_STYLES: Record<TouchStage, string> = {
  touch_1: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  touch_2: 'bg-amber-50 text-amber-700 border-amber-200',
  touch_3: 'bg-violet-50 text-violet-700 border-violet-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const STATUS_STYLES: Record<LeadStatus, string> = {
  queued: 'bg-blue-50 text-blue-700 border-blue-200',
  sent: 'bg-zinc-100 text-zinc-600 border-zinc-200',
  replied: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  booked: 'bg-teal-50 text-teal-700 border-teal-200',
  bounced: 'bg-rose-50 text-rose-700 border-rose-200',
  unsubscribed: 'bg-zinc-100 text-zinc-500 border-zinc-200',
};

export function TouchBadge({ stage }: { stage: TouchStage }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border tabular-nums ${TOUCH_STYLES[stage]}`}
    >
      {TOUCH_LABELS[stage]}
    </span>
  );
}

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium rounded border capitalize ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
