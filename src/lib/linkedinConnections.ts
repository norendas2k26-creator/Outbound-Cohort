import Papa from 'papaparse';
import type { Lead } from '../types/outbound';

export type LinkedInConnectionStatus = 'not_sent' | 'pending' | 'accepted';

export interface LinkedInConnectionRecord {
  status: LinkedInConnectionStatus;
  updatedAt: string;
  connectedOn?: string;
}

export interface ParsedLinkedInConnection {
  fullName: string;
  linkedinUrl: string;
  email: string;
  connectedOn: string;
}

export type ConnectionMatchMethod = 'url' | 'email' | 'name';

export interface MatchedConnectionItem {
  lead: Lead;
  connection: ParsedLinkedInConnection;
  method: ConnectionMatchMethod;
  alreadyAccepted: boolean;
}

export interface LinkedInSyncPreview {
  totalConnectionsInFile: number;
  newlyAccepted: MatchedConnectionItem[];
  alreadyAccepted: MatchedConnectionItem[];
  stillPending: Lead[];
}

export const LINKEDIN_SENT_INVITATIONS_URL =
  'https://www.linkedin.com/mynetwork/invitation-manager/sent/';

export const LINKEDIN_CONNECTION_STATUS_OPTIONS: ReadonlyArray<{
  value: LinkedInConnectionStatus;
  label: string;
}> = [
  { value: 'not_sent', label: 'Not Sent' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
];

export function normalizeLinkedInProfileUrl(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/([a-z0-9-]+\.)?linkedin\.com/, 'linkedin.com')
    .replace(/\/+$/, '')
    .split('?')[0];
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeFullName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getEffectiveLinkedInStatus(
  lead: Lead,
  record?: LinkedInConnectionRecord
): LinkedInConnectionStatus {
  if (lead.status === 'connected') {
    return 'accepted';
  }
  if (lead.linkedinStatus) {
    return lead.linkedinStatus;
  }
  return record?.status ?? 'not_sent';
}

function findHeaderLineIndex(lines: string[]): number {
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    const lower = lines[i].toLowerCase();
    if (
      lower.includes('first name') &&
      lower.includes('last name') &&
      (lower.includes('url') || lower.includes('connected on'))
    ) {
      return i;
    }
  }
  return 0;
}

function pickField(row: Record<string, string>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const candidate of candidates) {
    const target = candidate.toLowerCase();
    const match = entries.find(([key]) => key.trim().toLowerCase() === target);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return '';
}

export function parseLinkedInConnectionsCsvText(csvText: string): {
  connections: ParsedLinkedInConnection[];
  error: string | null;
} {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText.split(/\r?\n/);
  const headerIdx = findHeaderLineIndex(lines);
  const slicedCsv = lines.slice(headerIdx).join('\n').trim();

  if (!slicedCsv) {
    return { connections: [], error: 'The uploaded CSV file is empty.' };
  }

  const result = Papa.parse<Record<string, string>>(slicedCsv, {
    header: true,
    skipEmptyLines: 'greedy',
  });

  const headers = (result.meta.fields ?? []).map((h) => h.trim().toLowerCase());
  const hasExpectedHeader =
    headers.includes('first name') ||
    headers.includes('url') ||
    headers.includes('full name');

  if (!hasExpectedHeader || result.data.length === 0) {
    return {
      connections: [],
      error:
        'Could not detect LinkedIn Connections.csv columns (expected First Name, Last Name, URL, Connected On).',
    };
  }

  const connections: ParsedLinkedInConnection[] = [];
  for (const row of result.data) {
    const firstName = pickField(row, ['First Name', 'first_name']);
    const lastName = pickField(row, ['Last Name', 'last_name']);
    const explicitFullName = pickField(row, ['Full Name', 'Name', 'full_name']);
    const fullName =
      explicitFullName || [firstName, lastName].filter(Boolean).join(' ').trim();
    const linkedinUrl = pickField(row, ['URL', 'LinkedIn URL', 'Profile URL']);
    const email = pickField(row, ['Email Address', 'Email']);
    const connectedOn = pickField(row, ['Connected On', 'Connected']);

    if (!fullName && !linkedinUrl && !email) continue;
    connections.push({
      fullName,
      linkedinUrl,
      email,
      connectedOn,
    });
  }

  if (connections.length === 0) {
    return {
      connections: [],
      error: 'No valid connection rows were found in Connections.csv.',
    };
  }

  return { connections, error: null };
}

export function matchConnectionsAgainstLeads(
  connections: ParsedLinkedInConnection[],
  leads: Lead[],
  records: Record<string, LinkedInConnectionRecord> = {}
): LinkedInSyncPreview {
  const byUrl = new Map<string, ParsedLinkedInConnection>();
  const byEmail = new Map<string, ParsedLinkedInConnection>();
  const byNameCount = new Map<string, number>();
  const byName = new Map<string, ParsedLinkedInConnection>();

  for (const conn of connections) {
    if (conn.linkedinUrl) {
      const normUrl = normalizeLinkedInProfileUrl(conn.linkedinUrl);
      if (normUrl) byUrl.set(normUrl, conn);
    }
    if (conn.email) {
      const normEmail = normalizeEmail(conn.email);
      if (normEmail) byEmail.set(normEmail, conn);
    }
    if (conn.fullName) {
      const normName = normalizeFullName(conn.fullName);
      if (normName) {
        byNameCount.set(normName, (byNameCount.get(normName) ?? 0) + 1);
        byName.set(normName, conn);
      }
    }
  }

  const newlyAccepted: MatchedConnectionItem[] = [];
  const alreadyAccepted: MatchedConnectionItem[] = [];
  const stillPending: Lead[] = [];

  for (const lead of leads) {
    const currentStatus = getEffectiveLinkedInStatus(lead, records[lead.id]);
    let matchedConn: ParsedLinkedInConnection | undefined;
    let method: ConnectionMatchMethod | null = null;

    if (lead.linkedinUrl) {
      const found = byUrl.get(normalizeLinkedInProfileUrl(lead.linkedinUrl));
      if (found) {
        matchedConn = found;
        method = 'url';
      }
    }

    if (!matchedConn && lead.email) {
      const found = byEmail.get(normalizeEmail(lead.email));
      if (found) {
        matchedConn = found;
        method = 'email';
      }
    }

    if (!matchedConn && lead.fullName) {
      const normName = normalizeFullName(lead.fullName);
      if (normName && byNameCount.get(normName) === 1) {
        const found = byName.get(normName);
        if (found) {
          matchedConn = found;
          method = 'name';
        }
      }
    }

    if (matchedConn && method) {
      const item: MatchedConnectionItem = {
        lead,
        connection: matchedConn,
        method,
        alreadyAccepted: currentStatus === 'accepted',
      };
      if (currentStatus === 'accepted') {
        alreadyAccepted.push(item);
      } else {
        newlyAccepted.push(item);
      }
    } else if (currentStatus === 'pending') {
      stillPending.push(lead);
    }
  }

  return {
    totalConnectionsInFile: connections.length,
    newlyAccepted,
    alreadyAccepted,
    stillPending,
  };
}
