import type { LeadStatus } from '../types/outbound';

export const LEAD_STATUS_OPTIONS: ReadonlyArray<{
  value: LeadStatus;
  label: string;
}> = [
  { value: 'queued', label: 'Queued' },
  { value: 'connected', label: 'Connected' },
  { value: 'touch1_sent', label: 'Touch 1 Sent' },
  { value: 'touch2_sent', label: 'Touch 2 Sent' },
  { value: 'touch3_sent', label: 'Touch 3 Sent' },
  { value: 'replied_positive', label: 'Positive Reply' },
  { value: 'replied_negative', label: 'Not Interested' },
  { value: 'booked', label: 'Booked' },
  { value: 'archived', label: 'Archived' },
];
