import type { Lead } from '../types/outbound';

export type TouchStep = 'touch1' | 'touch2' | 'touch3';

export interface TouchEmailTemplate {
  subject: string;
  body: string;
}

export type TouchTemplates = Record<TouchStep, TouchEmailTemplate>;

export type ZohoRegion = 'com' | 'in' | 'eu' | 'com.au' | 'uk' | 'jp';

export const ZOHO_REGION_OPTIONS: ReadonlyArray<{
  value: ZohoRegion;
  label: string;
  url: string;
}> = [
  { value: 'com', label: 'mail.zoho.com (US / Global)', url: 'https://mail.zoho.com' },
  { value: 'in', label: 'mail.zoho.in (India)', url: 'https://mail.zoho.in' },
  { value: 'eu', label: 'mail.zoho.eu (Europe)', url: 'https://mail.zoho.eu' },
  { value: 'com.au', label: 'mail.zoho.com.au (Australia)', url: 'https://mail.zoho.com.au' },
  { value: 'uk', label: 'mail.zoho.uk (UK)', url: 'https://mail.zoho.uk' },
  { value: 'jp', label: 'mail.zoho.jp (Japan)', url: 'https://mail.zoho.jp' },
];

export const TEMPLATE_VARIABLES: ReadonlyArray<{
  token: string;
  description: string;
}> = [
  { token: '{{first_name}}', description: 'Lead first name' },
  { token: '{{full_name}}', description: 'Lead full name' },
  { token: '{{company}}', description: 'Company name' },
  { token: '{{title}}', description: 'Job title' },
  { token: '{{signal_note}}', description: 'Lead signal / hook' },
  { token: '{{sender_name}}', description: 'Your name or workspace' },
];

export const DEFAULT_TOUCH_TEMPLATES: TouchTemplates = {
  touch1: {
    subject: 'Quick question re: {{company}}',
    body: [
      'Hi {{first_name}},',
      '',
      'Noticed {{signal_note}}.',
      '',
      'Worth a brief 10-minute chat next week to see how we can help {{company}}?',
      '',
      'Best,',
      '{{sender_name}}',
    ].join('\n'),
  },
  touch2: {
    subject: 'Re: Quick question re: {{company}}',
    body: [
      'Hi {{first_name}},',
      '',
      'Bumping this up in case it got buried — curious if this is on your radar for {{company}} right now.',
      '',
      'Best,',
      '{{sender_name}}',
    ].join('\n'),
  },
  touch3: {
    subject: 'Closing the loop, {{first_name}}',
    body: [
      'Hi {{first_name}},',
      '',
      "Haven't heard back so I'll assume timing isn't right for {{company}}.",
      '',
      'Feel free to reach out anytime if priorities shift.',
      '',
      'Best,',
      '{{sender_name}}',
    ].join('\n'),
  },
};

export function getZohoWebmailUrl(region: ZohoRegion = 'com'): string {
  const match = ZOHO_REGION_OPTIONS.find((opt) => opt.value === region);
  return match?.url ?? 'https://mail.zoho.com';
}

export function extractFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return 'there';
  return trimmed.split(/\s+/)[0] || 'there';
}

function replaceTokens(text: string, values: Record<string, string>): string {
  let output = text;
  for (const [token, value] of Object.entries(values)) {
    output = output.split(token).join(value);
  }
  return output.replace(/\n{3,}/g, '\n\n').trim();
}

export function renderTouchTemplate(
  template: TouchEmailTemplate,
  lead: Lead,
  senderName: string
): TouchEmailTemplate {
  const companyFallback = lead.company.trim() || 'your team';
  const signalFallback = lead.signalNote.trim() || `your recent work at ${companyFallback}`;
  const values: Record<string, string> = {
    '{{first_name}}': extractFirstName(lead.fullName),
    '{{full_name}}': lead.fullName.trim() || 'there',
    '{{company}}': companyFallback,
    '{{title}}': lead.title.trim() || 'your role',
    '{{signal_note}}': signalFallback,
    '{{sender_name}}': senderName.trim() || 'Alex',
  };

  return {
    subject: replaceTokens(template.subject, values),
    body: replaceTokens(template.body, values),
  };
}

export function buildMailtoUrl(
  toEmail: string,
  subject: string,
  body: string
): string {
  const cleanEmail = toEmail.trim();
  const params = [
    `subject=${encodeURIComponent(subject)}`,
    `body=${encodeURIComponent(body)}`,
  ].join('&');
  return `mailto:${encodeURIComponent(cleanEmail)}?${params}`;
}
