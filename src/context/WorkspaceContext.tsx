import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  countTouchesLoggedToday,
  getLocalDateString,
} from '../lib/dateUtils';
import {
  INITIAL_COHORTS,
  INITIAL_LEADS,
  INITIAL_WORKSPACES,
} from '../lib/mockData';
import {
  DEFAULT_TOUCH_TEMPLATES,
  type TouchTemplates,
  type ZohoRegion,
} from '../lib/emailTemplates';
import type {
  LinkedInConnectionRecord,
  LinkedInConnectionStatus,
} from '../lib/linkedinConnections';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CohortRow, LeadRow, LeadUpdate, WorkspaceRow } from '../types/database';
import type { Cohort, Lead, Workspace } from '../types/outbound';
import { useAuth } from './authStore';
import {
  WorkspaceContext,
  type CadenceSettings,
  type CreateCohortResult,
  type CreateWorkspaceResult,
  type LeadPatch,
  type NewLeadInput,
} from './workspaceStore';

const ACTIVE_WORKSPACE_KEY_PREFIX = 'sprintpulse_active_workspace_';
const DEMO_WORKSPACES_KEY_PREFIX = 'sprintpulse_demo_workspaces_';
const DEMO_COHORTS_KEY_PREFIX = 'sprintpulse_demo_cohorts_';
const DEMO_LEADS_KEY_PREFIX = 'sprintpulse_demo_leads_';
const CADENCE_KEY_PREFIX = 'sprintpulse_cadence_';
const TEMPLATES_KEY_PREFIX = 'sprintpulse_touch_templates_';
const ZOHO_REGION_KEY_PREFIX = 'sprintpulse_zoho_region_';
const LI_STATUS_KEY_PREFIX = 'sprintpulse_li_status_';
const DEFAULT_CADENCE: CadenceSettings = {
  touch1ToTouch2Days: 3,
  touch2ToTouch3Days: 4,
};

function normalizeTemplates(
  raw: Partial<TouchTemplates> | null | undefined
): TouchTemplates {
  if (!raw) return DEFAULT_TOUCH_TEMPLATES;
  return {
    touch1: {
      subject: raw.touch1?.subject ?? DEFAULT_TOUCH_TEMPLATES.touch1.subject,
      body: raw.touch1?.body ?? DEFAULT_TOUCH_TEMPLATES.touch1.body,
    },
    touch2: {
      subject: raw.touch2?.subject ?? DEFAULT_TOUCH_TEMPLATES.touch2.subject,
      body: raw.touch2?.body ?? DEFAULT_TOUCH_TEMPLATES.touch2.body,
    },
    touch3: {
      subject: raw.touch3?.subject ?? DEFAULT_TOUCH_TEMPLATES.touch3.subject,
      body: raw.touch3?.body ?? DEFAULT_TOUCH_TEMPLATES.touch3.body,
    },
  };
}

function readTouchTemplates(workspaceId: string | null): TouchTemplates {
  if (!workspaceId) return DEFAULT_TOUCH_TEMPLATES;
  try {
    const raw = localStorage.getItem(`${TEMPLATES_KEY_PREFIX}${workspaceId}`);
    if (!raw) return DEFAULT_TOUCH_TEMPLATES;
    return normalizeTemplates(JSON.parse(raw) as Partial<TouchTemplates>);
  } catch {
    return DEFAULT_TOUCH_TEMPLATES;
  }
}

function readZohoRegion(workspaceId: string | null): ZohoRegion {
  if (!workspaceId) return 'com';
  try {
    const raw = localStorage.getItem(`${ZOHO_REGION_KEY_PREFIX}${workspaceId}`);
    if (
      raw === 'com' ||
      raw === 'in' ||
      raw === 'eu' ||
      raw === 'com.au' ||
      raw === 'uk' ||
      raw === 'jp'
    ) {
      return raw;
    }
    return 'com';
  } catch {
    return 'com';
  }
}

function readLinkedInStatuses(
  workspaceId: string | null
): Record<string, LinkedInConnectionRecord> {
  if (!workspaceId) return {};
  try {
    const raw = localStorage.getItem(`${LI_STATUS_KEY_PREFIX}${workspaceId}`);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LinkedInConnectionRecord>;
  } catch {
    return {};
  }
}

function readCadence(workspaceId: string | null): CadenceSettings {
  if (!workspaceId) return DEFAULT_CADENCE;
  try {
    const raw = localStorage.getItem(`${CADENCE_KEY_PREFIX}${workspaceId}`);
    if (!raw) return DEFAULT_CADENCE;
    const parsed = JSON.parse(raw) as Partial<CadenceSettings>;
    return {
      touch1ToTouch2Days: Math.max(
        1,
        Number(parsed.touch1ToTouch2Days) || DEFAULT_CADENCE.touch1ToTouch2Days
      ),
      touch2ToTouch3Days: Math.max(
        1,
        Number(parsed.touch2ToTouch3Days) || DEFAULT_CADENCE.touch2ToTouch3Days
      ),
    };
  } catch {
    return DEFAULT_CADENCE;
  }
}

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function mapRowToWorkspace(
  row: WorkspaceRow,
  userEmail?: string | null
): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: toSlug(row.name) || row.id.slice(0, 8),
    clientLabel: 'Client Workspace',
    dailySendCap: row.daily_send_cap,
    sentToday: 0,
    senderEmail: userEmail || 'outbound@workspace.local',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    cadenceT1T2Days: row.cadence_t1_t2_days,
    cadenceT2T3Days: row.cadence_t2_t3_days,
    touchTemplates: normalizeTemplates(row.touch_templates),
    zohoRegion: row.zoho_region,
  };
}

function mapLeadRow(row: LeadRow, cohortNameById: Map<string, string>): Lead {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    cohortId: row.cohort_id,
    cohortName: row.cohort_id
      ? cohortNameById.get(row.cohort_id) ?? 'Unassigned'
      : 'Unassigned',
    userId: row.user_id,
    fullName: row.full_name,
    company: row.company ?? '',
    title: row.title ?? '',
    email: row.email ?? '',
    linkedinUrl: row.linkedin_url ?? '',
    linkedinStatus:
      row.status === 'connected'
        ? 'accepted'
        : (row.linkedin_status ?? 'not_sent'),
    linkedinConnectedOn: row.linkedin_connected_on ?? null,
    signalNote: row.signal_note ?? '',
    status: row.status,
    touch1At: row.touch1_at,
    touch2At: row.touch2_at,
    touch3At: row.touch3_at,
    nextFollowupDate: row.next_followup_date,
    notes: row.notes ?? '',
    createdAt: row.created_at,
  };
}

function toLeadUpdatePayload(patch: LeadPatch): LeadUpdate {
  const dbPatch: LeadUpdate = {};
  if (patch.cohortId !== undefined) dbPatch.cohort_id = patch.cohortId;
  if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
  if (patch.company !== undefined) dbPatch.company = patch.company || null;
  if (patch.title !== undefined) dbPatch.title = patch.title || null;
  if (patch.email !== undefined) dbPatch.email = patch.email || null;
  if (patch.linkedinUrl !== undefined) {
    dbPatch.linkedin_url = patch.linkedinUrl || null;
  }
  if (patch.linkedinStatus !== undefined) {
    dbPatch.linkedin_status = patch.linkedinStatus;
  }
  if (patch.linkedinConnectedOn !== undefined) {
    dbPatch.linkedin_connected_on = patch.linkedinConnectedOn;
  }
  if (patch.signalNote !== undefined) {
    dbPatch.signal_note = patch.signalNote || null;
  }
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.touch1At !== undefined) dbPatch.touch1_at = patch.touch1At;
  if (patch.touch2At !== undefined) dbPatch.touch2_at = patch.touch2At;
  if (patch.touch3At !== undefined) dbPatch.touch3_at = patch.touch3At;
  if (patch.nextFollowupDate !== undefined) {
    dbPatch.next_followup_date = patch.nextFollowupDate;
  }
  if (patch.notes !== undefined) dbPatch.notes = patch.notes || null;
  return dbPatch;
}

function applyLeadPatch(
  lead: Lead,
  patch: LeadPatch,
  cohortNameById: Map<string, string>
): Lead {
  const nextCohortId =
    patch.cohortId !== undefined ? patch.cohortId : lead.cohortId;
  return {
    ...lead,
    ...patch,
    cohortId: nextCohortId,
    cohortName: nextCohortId
      ? cohortNameById.get(nextCohortId) ?? lead.cohortName
      : 'Unassigned',
  };
}

function computeCohortStats(
  cohort: Cohort,
  workspaceLeads: Lead[]
): Cohort {
  const cohortLeads = workspaceLeads.filter((l) => l.cohortId === cohort.id);
  return {
    ...cohort,
    totalLeads: cohortLeads.length,
    touch1Count: cohortLeads.filter(
      (l) => l.status === 'queued' || l.status === 'connected'
    ).length,
    touch2Count: cohortLeads.filter((l) => l.status === 'touch1_sent').length,
    touch3Count: cohortLeads.filter((l) => l.status === 'touch2_sent').length,
    repliedCount: cohortLeads.filter((l) => l.status === 'replied_positive')
      .length,
    bookedCount: cohortLeads.filter((l) => l.status === 'booked').length,
  };
}

function getStorageKey(prefix: string, userId: string): string {
  return `${prefix}${userId}`;
}

function readDemoStoredArray<T>(
  prefix: string,
  userId: string | undefined,
  fallback: T[]
): T[] {
  if (!userId) return fallback;
  try {
    const raw = localStorage.getItem(getStorageKey(prefix, userId));
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function WorkspaceProviderInner({
  user,
  children,
}: {
  user: User | null;
  children: ReactNode;
}) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(Boolean(user));
  const [leadsLoading, setLeadsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [allCohorts, setAllCohorts] = useState<Cohort[]>(() =>
    isSupabaseConfigured
      ? []
      : readDemoStoredArray(DEMO_COHORTS_KEY_PREFIX, user?.id, INITIAL_COHORTS)
  );
  const [allLeads, setAllLeads] = useState<Lead[]>(() =>
    isSupabaseConfigured
      ? []
      : readDemoStoredArray(DEMO_LEADS_KEY_PREFIX, user?.id, INITIAL_LEADS)
  );

  useEffect(() => {
    if ((isSupabaseConfigured && supabase) || !user) return;
    try {
      localStorage.setItem(
        getStorageKey(DEMO_COHORTS_KEY_PREFIX, user.id),
        JSON.stringify(allCohorts)
      );
    } catch {
      // Ignore storage write failures
    }
  }, [allCohorts, user]);

  useEffect(() => {
    if ((isSupabaseConfigured && supabase) || !user) return;
    try {
      localStorage.setItem(
        getStorageKey(DEMO_LEADS_KEY_PREFIX, user.id),
        JSON.stringify(allLeads)
      );
    } catch {
      // Ignore storage write failures
    }
  }, [allLeads, user]);

  const persistActiveWorkspaceId = useCallback(
    (userId: string, workspaceId: string) => {
      try {
        localStorage.setItem(
          getStorageKey(ACTIVE_WORKSPACE_KEY_PREFIX, userId),
          workspaceId
        );
      } catch {
        // Ignore storage write failures
      }
    },
    []
  );

  const resolveInitialActiveId = useCallback(
    (userId: string, list: Workspace[]): string | null => {
      if (list.length === 0) return null;
      try {
        const storedId = localStorage.getItem(
          getStorageKey(ACTIVE_WORKSPACE_KEY_PREFIX, userId)
        );
        if (storedId && list.some((ws) => ws.id === storedId)) {
          return storedId;
        }
      } catch {
        // Ignore storage read failures
      }
      const fallbackId = list[0].id;
      persistActiveWorkspaceId(userId, fallbackId);
      return fallbackId;
    },
    [persistActiveWorkspaceId]
  );

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadWorkspaces(currentUserId: string, currentEmail?: string) {
      if (!isSupabaseConfigured || !supabase) {
        await Promise.resolve();
        let list: Workspace[] = [];
        try {
          const raw = localStorage.getItem(
            getStorageKey(DEMO_WORKSPACES_KEY_PREFIX, currentUserId)
          );
          if (raw) {
            list = JSON.parse(raw) as Workspace[];
          }
        } catch {
          list = [];
        }

        if (list.length === 0) {
          list =
            INITIAL_WORKSPACES.length > 0
              ? INITIAL_WORKSPACES
              : [
                  {
                    id: `ws_${crypto.randomUUID()}`,
                    name: 'My First Workspace',
                    slug: 'my-first-workspace',
                    clientLabel: 'Default Workspace',
                    dailySendCap: 20,
                    sentToday: 0,
                    senderEmail: currentEmail || 'alex@sprintpulse.io',
                    timezone: 'UTC',
                  },
                ];
          try {
            localStorage.setItem(
              getStorageKey(DEMO_WORKSPACES_KEY_PREFIX, currentUserId),
              JSON.stringify(list)
            );
          } catch {
            // Ignore storage write failures
          }
        }

        if (!cancelled) {
          setWorkspaces(list);
          setActiveWorkspaceIdState(resolveInitialActiveId(currentUserId, list));
          setLoading(false);
        }
        return;
      }

      const { data, error: fetchError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('user_id', currentUserId)
        .order('created_at', { ascending: true });

      if (cancelled) return;

      if (fetchError) {
        setError(fetchError.message);
        setLoading(false);
        return;
      }

      let rows = data ?? [];

      if (rows.length === 0) {
        const { data: createdRow, error: createError } = await supabase
          .from('workspaces')
          .insert({
            user_id: currentUserId,
            name: 'My First Workspace',
            daily_send_cap: 20,
          })
          .select('*')
          .single();

        if (cancelled) return;

        if (createError) {
          setError(createError.message);
          setLoading(false);
          return;
        }
        if (createdRow) {
          rows = [createdRow];
        }
      }

      const mapped = rows.map((row) => mapRowToWorkspace(row, currentEmail));
      setWorkspaces(mapped);
      setActiveWorkspaceIdState(resolveInitialActiveId(currentUserId, mapped));
      setLoading(false);
    }

    void loadWorkspaces(user.id, user.email);

    return () => {
      cancelled = true;
    };
  }, [user, resolveInitialActiveId]);

  const rawActiveWorkspace = useMemo(() => {
    if (workspaces.length === 0) return null;
    return (
      workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0]
    );
  }, [workspaces, activeWorkspaceId]);

  const fetchWorkspaceCohortsAndLeads = useCallback(
    async (workspaceId: string, userId: string) => {
      if (!isSupabaseConfigured || !supabase) return;

      setLeadsLoading(true);
      const [cohortsRes, leadsRes] = await Promise.all([
        supabase
          .from('cohorts')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('leads')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ]);

      const cohortRows: CohortRow[] = cohortsRes.data ?? [];
      const leadRows: LeadRow[] = leadsRes.data ?? [];

      const cohortNameById = new Map<string, string>(
        cohortRows.map((c) => [c.id, c.name])
      );
      const mappedLeads = leadRows.map((row) =>
        mapLeadRow(row, cohortNameById)
      );
      const mappedCohorts: Cohort[] = cohortRows.map((row) =>
        computeCohortStats(
          {
            id: row.id,
            workspaceId: row.workspace_id,
            name: row.name,
            targetDescription: row.target_description ?? undefined,
            createdAt: row.created_at.slice(0, 10),
            status: 'active',
            totalLeads: 0,
            touch1Count: 0,
            touch2Count: 0,
            touch3Count: 0,
            repliedCount: 0,
            bookedCount: 0,
          },
          mappedLeads
        )
      );

      setAllLeads((prev) => [
        ...prev.filter((l) => l.workspaceId !== workspaceId),
        ...mappedLeads,
      ]);
      setAllCohorts((prev) => [
        ...prev.filter((c) => c.workspaceId !== workspaceId),
        ...mappedCohorts,
      ]);
      setLeadsLoading(false);
    },
    []
  );

  const activeWorkspaceIdValue = rawActiveWorkspace?.id ?? null;

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user || !activeWorkspaceIdValue) {
      return;
    }

    let cancelled = false;
    const workspaceId = activeWorkspaceIdValue;
    const userId = user.id;

    async function load() {
      if (!supabase) return;
      const [cohortsRes, leadsRes] = await Promise.all([
        supabase
          .from('cohorts')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('leads')
          .select('*')
          .eq('workspace_id', workspaceId)
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ]);

      if (cancelled) return;

      const cohortRows: CohortRow[] = cohortsRes.data ?? [];
      const leadRows: LeadRow[] = leadsRes.data ?? [];

      const cohortNameById = new Map<string, string>(
        cohortRows.map((c) => [c.id, c.name])
      );
      const mappedLeads = leadRows.map((row) =>
        mapLeadRow(row, cohortNameById)
      );
      const mappedCohorts: Cohort[] = cohortRows.map((row) =>
        computeCohortStats(
          {
            id: row.id,
            workspaceId: row.workspace_id,
            name: row.name,
            targetDescription: row.target_description ?? undefined,
            createdAt: row.created_at.slice(0, 10),
            status: 'active',
            totalLeads: 0,
            touch1Count: 0,
            touch2Count: 0,
            touch3Count: 0,
            repliedCount: 0,
            bookedCount: 0,
          },
          mappedLeads
        )
      );

      setAllLeads((prev) => [
        ...prev.filter((l) => l.workspaceId !== workspaceId),
        ...mappedLeads,
      ]);
      setAllCohorts((prev) => [
        ...prev.filter((c) => c.workspaceId !== workspaceId),
        ...mappedCohorts,
      ]);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [user, activeWorkspaceIdValue]);

  const refreshWorkspaceData = useCallback(async () => {
    if (!user || !activeWorkspaceIdValue) return;
    await fetchWorkspaceCohortsAndLeads(activeWorkspaceIdValue, user.id);
  }, [user, activeWorkspaceIdValue, fetchWorkspaceCohortsAndLeads]);

  const setActiveWorkspaceId = useCallback(
    (id: string) => {
      setActiveWorkspaceIdState(id);
      if (user) {
        persistActiveWorkspaceId(user.id, id);
      }
    },
    [user, persistActiveWorkspaceId]
  );

  const createWorkspace = useCallback(
    async (
      name: string,
      dailySendCap = 20
    ): Promise<CreateWorkspaceResult> => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return { workspace: null, error: 'Workspace name is required.' };
      }
      if (!user) {
        return { workspace: null, error: 'You must be signed in.' };
      }

      const safeCap = Math.max(1, Math.min(500, Math.round(dailySendCap)));

      if (!isSupabaseConfigured || !supabase) {
        const newWorkspace: Workspace = {
          id: `ws_${crypto.randomUUID()}`,
          name: trimmedName,
          slug: toSlug(trimmedName) || 'workspace',
          clientLabel: 'Client Workspace',
          dailySendCap: safeCap,
          sentToday: 0,
          senderEmail: user.email || 'alex@sprintpulse.io',
          timezone:
            Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        };

        setWorkspaces((prev) => {
          const next = [...prev, newWorkspace];
          try {
            localStorage.setItem(
              getStorageKey(DEMO_WORKSPACES_KEY_PREFIX, user.id),
              JSON.stringify(next)
            );
          } catch {
            // Ignore storage write failures
          }
          return next;
        });
        setActiveWorkspaceId(newWorkspace.id);
        return { workspace: newWorkspace, error: null };
      }

      const { data, error: insertError } = await supabase
        .from('workspaces')
        .insert({
          user_id: user.id,
          name: trimmedName,
          daily_send_cap: safeCap,
        })
        .select('*')
        .single();

      if (insertError || !data) {
        return {
          workspace: null,
          error: insertError?.message || 'Failed to create workspace.',
        };
      }

      const mapped = mapRowToWorkspace(data, user.email);
      setWorkspaces((prev) => [...prev, mapped]);
      setActiveWorkspaceId(mapped.id);
      return { workspace: mapped, error: null };
    },
    [user, setActiveWorkspaceId]
  );

  const deleteWorkspace = useCallback(
    async (workspaceId: string): Promise<{ error: string | null }> => {
      if (!user) {
        return { error: 'You must be signed in.' };
      }
      if (workspaces.length <= 1) {
        return { error: 'You must keep at least one workspace.' };
      }
      if (!workspaces.some((ws) => ws.id === workspaceId)) {
        return { error: 'Workspace not found.' };
      }

      const prevWorkspaces = workspaces;
      const prevCohorts = allCohorts;
      const prevLeads = allLeads;
      const prevActiveId = activeWorkspaceId;

      const remaining = workspaces.filter((ws) => ws.id !== workspaceId);

      setWorkspaces(remaining);
      setAllCohorts((prev) => prev.filter((c) => c.workspaceId !== workspaceId));
      setAllLeads((prev) => prev.filter((l) => l.workspaceId !== workspaceId));

      if (rawActiveWorkspace?.id === workspaceId && remaining[0]) {
        setActiveWorkspaceId(remaining[0].id);
      }

      if (!isSupabaseConfigured || !supabase) {
        try {
          localStorage.setItem(
            getStorageKey(DEMO_WORKSPACES_KEY_PREFIX, user.id),
            JSON.stringify(remaining)
          );
        } catch {
          // Ignore storage write failures
        }
      } else {
        const { error: deleteError } = await supabase
          .from('workspaces')
          .delete()
          .eq('id', workspaceId)
          .eq('user_id', user.id);

        if (deleteError) {
          setWorkspaces(prevWorkspaces);
          setAllCohorts(prevCohorts);
          setAllLeads(prevLeads);
          if (prevActiveId) {
            setActiveWorkspaceId(prevActiveId);
          }
          return { error: deleteError.message };
        }
      }

      try {
        localStorage.removeItem(`${CADENCE_KEY_PREFIX}${workspaceId}`);
        localStorage.removeItem(`${TEMPLATES_KEY_PREFIX}${workspaceId}`);
        localStorage.removeItem(`${ZOHO_REGION_KEY_PREFIX}${workspaceId}`);
        localStorage.removeItem(`${LI_STATUS_KEY_PREFIX}${workspaceId}`);
      } catch {
        // Ignore storage cleanup failures
      }

      return { error: null };
    },
    [
      user,
      workspaces,
      allCohorts,
      allLeads,
      activeWorkspaceId,
      rawActiveWorkspace?.id,
      setActiveWorkspaceId,
    ]
  );

  const createCohort = useCallback(
    async (
      name: string,
      targetDescription?: string
    ): Promise<CreateCohortResult> => {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return { cohort: null, error: 'Cohort name is required.' };
      }
      if (!user || !rawActiveWorkspace) {
        return { cohort: null, error: 'No active workspace selected.' };
      }

      if (!isSupabaseConfigured || !supabase) {
        const newCohort: Cohort = {
          id: `coh_${crypto.randomUUID()}`,
          workspaceId: rawActiveWorkspace.id,
          name: trimmedName,
          targetDescription: targetDescription?.trim() || undefined,
          createdAt: getLocalDateString(),
          status: 'active',
          totalLeads: 0,
          touch1Count: 0,
          touch2Count: 0,
          touch3Count: 0,
          repliedCount: 0,
          bookedCount: 0,
        };
        setAllCohorts((prev) => [newCohort, ...prev]);
        return { cohort: newCohort, error: null };
      }

      const { data, error: insertError } = await supabase
        .from('cohorts')
        .insert({
          workspace_id: rawActiveWorkspace.id,
          user_id: user.id,
          name: trimmedName,
          target_description: targetDescription?.trim() || null,
        })
        .select('*')
        .single();

      if (insertError || !data) {
        return {
          cohort: null,
          error: insertError?.message || 'Failed to create cohort.',
        };
      }

      const mapped: Cohort = {
        id: data.id,
        workspaceId: data.workspace_id,
        name: data.name,
        targetDescription: data.target_description ?? undefined,
        createdAt: data.created_at.slice(0, 10),
        status: 'active',
        totalLeads: 0,
        touch1Count: 0,
        touch2Count: 0,
        touch3Count: 0,
        repliedCount: 0,
        bookedCount: 0,
      };
      setAllCohorts((prev) => [mapped, ...prev]);
      return { cohort: mapped, error: null };
    },
    [user, rawActiveWorkspace]
  );

  const renameCohort = useCallback(
    async (cohortId: string, name: string): Promise<{ error: string | null }> => {
      const trimmed = name.trim();
      if (!trimmed) return { error: 'Cohort name cannot be empty.' };
      if (!user) return { error: 'You must be signed in.' };

      const prevCohorts = allCohorts;
      const prevLeads = allLeads;

      setAllCohorts((prev) =>
        prev.map((c) => (c.id === cohortId ? { ...c, name: trimmed } : c))
      );
      setAllLeads((prev) =>
        prev.map((l) =>
          l.cohortId === cohortId ? { ...l, cohortName: trimmed } : l
        )
      );

      if (isSupabaseConfigured && supabase) {
        const { error: updateError } = await supabase
          .from('cohorts')
          .update({ name: trimmed })
          .eq('id', cohortId)
          .eq('user_id', user.id);

        if (updateError) {
          setAllCohorts(prevCohorts);
          setAllLeads(prevLeads);
          return { error: updateError.message };
        }
      }

      return { error: null };
    },
    [allCohorts, allLeads, user]
  );

  const deleteCohort = useCallback(
    async (cohortId: string): Promise<{ error: string | null }> => {
      if (!user) return { error: 'You must be signed in.' };

      const prevCohorts = allCohorts;
      const prevLeads = allLeads;

      setAllCohorts((prev) => prev.filter((c) => c.id !== cohortId));
      setAllLeads((prev) =>
        prev.map((l) =>
          l.cohortId === cohortId
            ? { ...l, cohortId: null, cohortName: 'Unassigned' }
            : l
        )
      );

      if (isSupabaseConfigured && supabase) {
        const { error: deleteError } = await supabase
          .from('cohorts')
          .delete()
          .eq('id', cohortId)
          .eq('user_id', user.id);

        if (deleteError) {
          setAllCohorts(prevCohorts);
          setAllLeads(prevLeads);
          return { error: deleteError.message };
        }
      }

      return { error: null };
    },
    [allCohorts, allLeads, user]
  );

  const appendImportedLeads = useCallback((imported: Lead[], _cohortId: string) => {
    if (imported.length === 0) return;
    setAllLeads((prev) => [...imported, ...prev]);
  }, []);

  const leads = useMemo(() => {
    if (!rawActiveWorkspace) return [];
    return allLeads.filter((l) => l.workspaceId === rawActiveWorkspace.id);
  }, [allLeads, rawActiveWorkspace]);

  const cohorts = useMemo(() => {
    if (!rawActiveWorkspace) return [];
    return allCohorts
      .filter((c) => c.workspaceId === rawActiveWorkspace.id)
      .map((cohort) => computeCohortStats(cohort, leads));
  }, [allCohorts, rawActiveWorkspace, leads]);

  const cohortNameById = useMemo(
    () => new Map(cohorts.map((c) => [c.id, c.name])),
    [cohorts]
  );

  const enrichedWorkspaces = useMemo(() => {
    return workspaces.map((ws) => {
      const wsLeads = allLeads.filter((l) => l.workspaceId === ws.id);
      return {
        ...ws,
        sentToday: countTouchesLoggedToday(wsLeads),
      };
    });
  }, [workspaces, allLeads]);

  const activeWorkspace = useMemo(() => {
    if (!rawActiveWorkspace) return null;
    return (
      enrichedWorkspaces.find((ws) => ws.id === rawActiveWorkspace.id) ??
      rawActiveWorkspace
    );
  }, [enrichedWorkspaces, rawActiveWorkspace]);

  const createLead = useCallback(
    async (
      input: NewLeadInput
    ): Promise<{ lead: Lead | null; error: string | null }> => {
      const fullName = input.fullName.trim();
      if (!fullName) {
        return { lead: null, error: 'Full Name is required.' };
      }
      if (!user || !rawActiveWorkspace) {
        return { lead: null, error: 'No active workspace selected.' };
      }

      const today = getLocalDateString();
      const status = input.status ?? 'queued';
      const nextFollowupDate =
        input.nextFollowupDate !== undefined ? input.nextFollowupDate : today;

      if (!isSupabaseConfigured || !supabase) {
        const created: Lead = {
          id: `ld_${crypto.randomUUID()}`,
          workspaceId: rawActiveWorkspace.id,
          cohortId: input.cohortId,
          cohortName: input.cohortId
            ? cohortNameById.get(input.cohortId) ?? 'Unassigned'
            : 'Unassigned',
          userId: user.id,
          fullName,
          company: input.company?.trim() ?? '',
          title: input.title?.trim() ?? '',
          email: input.email?.trim() ?? '',
          linkedinUrl: input.linkedinUrl?.trim() ?? '',
          linkedinStatus: status === 'connected' ? 'accepted' : 'not_sent',
          linkedinConnectedOn: null,
          signalNote: input.signalNote?.trim() ?? '',
          status,
          touch1At: null,
          touch2At: null,
          touch3At: null,
          nextFollowupDate,
          notes: input.notes?.trim() ?? '',
          createdAt: new Date().toISOString(),
        };
        setAllLeads((prev) => [created, ...prev]);
        return { lead: created, error: null };
      }

      const { data, error: insertError } = await supabase
        .from('leads')
        .insert({
          workspace_id: rawActiveWorkspace.id,
          cohort_id: input.cohortId,
          user_id: user.id,
          full_name: fullName,
          company: input.company?.trim() || null,
          title: input.title?.trim() || null,
          email: input.email?.trim() || null,
          linkedin_url: input.linkedinUrl?.trim() || null,
          signal_note: input.signalNote?.trim() || null,
          notes: input.notes?.trim() || null,
          status,
          next_followup_date: nextFollowupDate,
        })
        .select('*')
        .single();

      if (insertError || !data) {
        return {
          lead: null,
          error: insertError?.message || 'Failed to add lead.',
        };
      }

      const mapped = mapLeadRow(data, cohortNameById);
      setAllLeads((prev) => [mapped, ...prev]);
      return { lead: mapped, error: null };
    },
    [user, rawActiveWorkspace, cohortNameById]
  );

  const updateLead = useCallback(
    async (leadId: string, patch: LeadPatch): Promise<{ error: string | null }> => {
      const previous = allLeads.find((l) => l.id === leadId);
      if (!previous) {
        return { error: 'Lead not found.' };
      }

      const effectivePatch: LeadPatch = { ...patch };
      if (
        effectivePatch.status === 'connected' &&
        effectivePatch.linkedinStatus === undefined
      ) {
        effectivePatch.linkedinStatus = 'accepted';
      }

      setAllLeads((prev) =>
        prev.map((lead) =>
          lead.id === leadId
            ? applyLeadPatch(lead, effectivePatch, cohortNameById)
            : lead
        )
      );

      if (isSupabaseConfigured && supabase && user) {
        const dbPatch = toLeadUpdatePayload(effectivePatch);
        const { error: updateError } = await supabase
          .from('leads')
          .update(dbPatch)
          .eq('id', leadId)
          .eq('user_id', user.id);

        if (updateError) {
          setAllLeads((prev) =>
            prev.map((lead) => (lead.id === leadId ? previous : lead))
          );
          return { error: updateError.message };
        }
      }

      return { error: null };
    },
    [allLeads, cohortNameById, user]
  );

  const bulkUpdateLeads = useCallback(
    async (
      leadIds: string[],
      patch: LeadPatch
    ): Promise<{ error: string | null }> => {
      if (leadIds.length === 0) return { error: null };

      const idSet = new Set(leadIds);
      const snapshot = allLeads;

      setAllLeads((prev) =>
        prev.map((lead) =>
          idSet.has(lead.id)
            ? applyLeadPatch(lead, patch, cohortNameById)
            : lead
        )
      );

      if (isSupabaseConfigured && supabase && user) {
        const dbPatch = toLeadUpdatePayload(patch);
        const { error: updateError } = await supabase
          .from('leads')
          .update(dbPatch)
          .in('id', leadIds)
          .eq('user_id', user.id);

        if (updateError) {
          setAllLeads(snapshot);
          return { error: updateError.message };
        }
      }

      return { error: null };
    },
    [allLeads, cohortNameById, user]
  );

  const bulkDeleteLeads = useCallback(
    async (leadIds: string[]): Promise<{ error: string | null }> => {
      if (leadIds.length === 0) return { error: null };

      const idSet = new Set(leadIds);
      const snapshot = allLeads;

      setAllLeads((prev) => prev.filter((lead) => !idSet.has(lead.id)));

      if (isSupabaseConfigured && supabase && user) {
        const { error: deleteError } = await supabase
          .from('leads')
          .delete()
          .in('id', leadIds)
          .eq('user_id', user.id);

        if (deleteError) {
          setAllLeads(snapshot);
          return { error: deleteError.message };
        }
      }

      return { error: null };
    },
    [allLeads, user]
  );

  const updateWorkspace = useCallback(
    async (
      workspaceId: string,
      patch: { name?: string; dailySendCap?: number }
    ): Promise<{ error: string | null }> => {
      const nextName = patch.name?.trim();
      if (patch.name !== undefined && !nextName) {
        return { error: 'Workspace name cannot be empty.' };
      }
      const nextCap =
        patch.dailySendCap !== undefined
          ? Math.max(1, Math.min(500, Math.round(patch.dailySendCap)))
          : undefined;

      const snapshot = workspaces;

      setWorkspaces((prev) => {
        const next = prev.map((ws) => {
          if (ws.id !== workspaceId) return ws;
          return {
            ...ws,
            name: nextName ?? ws.name,
            slug: nextName ? toSlug(nextName) || ws.slug : ws.slug,
            dailySendCap: nextCap ?? ws.dailySendCap,
          };
        });
        if (user && (!isSupabaseConfigured || !supabase)) {
          try {
            localStorage.setItem(
              getStorageKey(DEMO_WORKSPACES_KEY_PREFIX, user.id),
              JSON.stringify(next)
            );
          } catch {
            // Ignore storage write failures
          }
        }
        return next;
      });

      if (isSupabaseConfigured && supabase && user) {
        const dbPatch: { name?: string; daily_send_cap?: number } = {};
        if (nextName !== undefined) dbPatch.name = nextName;
        if (nextCap !== undefined) dbPatch.daily_send_cap = nextCap;

        const { error: updateError } = await supabase
          .from('workspaces')
          .update(dbPatch)
          .eq('id', workspaceId)
          .eq('user_id', user.id);

        if (updateError) {
          setWorkspaces(snapshot);
          return { error: updateError.message };
        }
      }

      return { error: null };
    },
    [user, workspaces]
  );

  const updateWorkspaceCap = useCallback(
    async (workspaceId: string, dailySendCap: number) => {
      await updateWorkspace(workspaceId, { dailySendCap });
    },
    [updateWorkspace]
  );

  const [cadenceTick, setCadenceTick] = useState(0);
  const cadence = useMemo<CadenceSettings>(() => {
    void cadenceTick;
    if (
      isSupabaseConfigured &&
      rawActiveWorkspace?.cadenceT1T2Days !== undefined &&
      rawActiveWorkspace?.cadenceT2T3Days !== undefined
    ) {
      return {
        touch1ToTouch2Days: rawActiveWorkspace.cadenceT1T2Days,
        touch2ToTouch3Days: rawActiveWorkspace.cadenceT2T3Days,
      };
    }
    return readCadence(rawActiveWorkspace?.id ?? null);
  }, [rawActiveWorkspace, cadenceTick]);

  const updateCadence = useCallback(
    (workspaceId: string, next: CadenceSettings) => {
      const normalized: CadenceSettings = {
        touch1ToTouch2Days: Math.max(1, Math.min(30, Math.round(next.touch1ToTouch2Days))),
        touch2ToTouch3Days: Math.max(1, Math.min(30, Math.round(next.touch2ToTouch3Days))),
      };
      try {
        localStorage.setItem(
          `${CADENCE_KEY_PREFIX}${workspaceId}`,
          JSON.stringify(normalized)
        );
      } catch {
        // Ignore storage write failures
      }
      setWorkspaces((prev) =>
        prev.map((ws) =>
          ws.id === workspaceId
            ? {
                ...ws,
                cadenceT1T2Days: normalized.touch1ToTouch2Days,
                cadenceT2T3Days: normalized.touch2ToTouch3Days,
              }
            : ws
        )
      );
      if (isSupabaseConfigured && supabase && user) {
        void supabase
          .from('workspaces')
          .update({
            cadence_t1_t2_days: normalized.touch1ToTouch2Days,
            cadence_t2_t3_days: normalized.touch2ToTouch3Days,
          })
          .eq('id', workspaceId)
          .eq('user_id', user.id);
      }
      setCadenceTick((t) => t + 1);
    },
    [user]
  );

  const [templatesTick, setTemplatesTick] = useState(0);
  const touchTemplates = useMemo<TouchTemplates>(() => {
    void templatesTick;
    if (isSupabaseConfigured && rawActiveWorkspace?.touchTemplates) {
      return rawActiveWorkspace.touchTemplates;
    }
    return readTouchTemplates(rawActiveWorkspace?.id ?? null);
  }, [rawActiveWorkspace, templatesTick]);

  const updateTouchTemplates = useCallback(
    (workspaceId: string, next: TouchTemplates) => {
      try {
        localStorage.setItem(
          `${TEMPLATES_KEY_PREFIX}${workspaceId}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage write failures
      }
      setWorkspaces((prev) =>
        prev.map((ws) =>
          ws.id === workspaceId ? { ...ws, touchTemplates: next } : ws
        )
      );
      if (isSupabaseConfigured && supabase && user) {
        void supabase
          .from('workspaces')
          .update({ touch_templates: next })
          .eq('id', workspaceId)
          .eq('user_id', user.id);
      }
      setTemplatesTick((t) => t + 1);
    },
    [user]
  );

  const [zohoRegionTick, setZohoRegionTick] = useState(0);
  const zohoRegion = useMemo<ZohoRegion>(() => {
    void zohoRegionTick;
    if (isSupabaseConfigured && rawActiveWorkspace?.zohoRegion) {
      return rawActiveWorkspace.zohoRegion;
    }
    return readZohoRegion(rawActiveWorkspace?.id ?? null);
  }, [rawActiveWorkspace, zohoRegionTick]);

  const updateZohoRegion = useCallback(
    (workspaceId: string, region: ZohoRegion) => {
      try {
        localStorage.setItem(`${ZOHO_REGION_KEY_PREFIX}${workspaceId}`, region);
      } catch {
        // Ignore storage write failures
      }
      setWorkspaces((prev) =>
        prev.map((ws) =>
          ws.id === workspaceId ? { ...ws, zohoRegion: region } : ws
        )
      );
      if (isSupabaseConfigured && supabase && user) {
        void supabase
          .from('workspaces')
          .update({ zoho_region: region })
          .eq('id', workspaceId)
          .eq('user_id', user.id);
      }
      setZohoRegionTick((t) => t + 1);
    },
    [user]
  );

  const [linkedinTick, setLinkedinTick] = useState(0);
  const linkedinStatuses = useMemo<Record<string, LinkedInConnectionRecord>>(() => {
    void linkedinTick;
    const fallbackMap = readLinkedInStatuses(rawActiveWorkspace?.id ?? null);
    const merged: Record<string, LinkedInConnectionRecord> = { ...fallbackMap };
    for (const lead of leads) {
      if (lead.status === 'connected') {
        merged[lead.id] = {
          status: 'accepted',
          updatedAt: lead.createdAt,
          connectedOn: lead.linkedinConnectedOn ?? undefined,
        };
      } else if (lead.linkedinStatus) {
        merged[lead.id] = {
          status: lead.linkedinStatus,
          updatedAt: lead.createdAt,
          connectedOn: lead.linkedinConnectedOn ?? undefined,
        };
      }
    }
    return merged;
  }, [rawActiveWorkspace?.id, leads, linkedinTick]);

  const bulkSetLinkedInStatus = useCallback(
    async (
      leadIds: string[],
      status: LinkedInConnectionStatus,
      options?: { connectedOnByLeadId?: Record<string, string> }
    ): Promise<{ error: string | null }> => {
      if (!rawActiveWorkspace || leadIds.length === 0) {
        return { error: null };
      }

      const workspaceId = rawActiveWorkspace.id;
      const currentMap = readLinkedInStatuses(workspaceId);
      const nextMap: Record<string, LinkedInConnectionRecord> = { ...currentMap };
      const nowIso = new Date().toISOString();

      for (const leadId of leadIds) {
        if (status === 'not_sent') {
          delete nextMap[leadId];
        } else {
          nextMap[leadId] = {
            status,
            updatedAt: nowIso,
            connectedOn:
              options?.connectedOnByLeadId?.[leadId] ??
              currentMap[leadId]?.connectedOn,
          };
        }
      }

      try {
        localStorage.setItem(
          `${LI_STATUS_KEY_PREFIX}${workspaceId}`,
          JSON.stringify(nextMap)
        );
      } catch {
        // Ignore storage write failures
      }
      setLinkedinTick((t) => t + 1);

      const idSet = new Set(leadIds);
      const snapshot = allLeads;

      setAllLeads((prev) =>
        prev.map((lead) => {
          if (!idSet.has(lead.id)) return lead;
          const nextLeadStatus =
            status === 'accepted' && lead.status === 'queued'
              ? 'connected'
              : status !== 'accepted' && lead.status === 'connected'
                ? 'queued'
                : lead.status;
          const nextConnectedOn =
            options?.connectedOnByLeadId?.[lead.id] ??
            (status === 'not_sent' ? null : lead.linkedinConnectedOn);
          return {
            ...lead,
            status: nextLeadStatus,
            linkedinStatus: status,
            linkedinConnectedOn: nextConnectedOn,
          };
        })
      );

      if (isSupabaseConfigured && supabase && user) {
        const promoteIds = leads
          .filter((l) => idSet.has(l.id) && status === 'accepted' && l.status === 'queued')
          .map((l) => l.id);
        const demoteIds = leads
          .filter((l) => idSet.has(l.id) && status !== 'accepted' && l.status === 'connected')
          .map((l) => l.id);
        const unchangedStatusIds = leadIds.filter(
          (id) => !promoteIds.includes(id) && !demoteIds.includes(id)
        );

        const updates: PromiseLike<{ error: { message: string } | null }>[] = [];

        if (promoteIds.length > 0) {
          updates.push(
            supabase
              .from('leads')
              .update({ linkedin_status: status, status: 'connected' })
              .in('id', promoteIds)
              .eq('user_id', user.id)
          );
        }
        if (demoteIds.length > 0) {
          updates.push(
            supabase
              .from('leads')
              .update({ linkedin_status: status, status: 'queued' })
              .in('id', demoteIds)
              .eq('user_id', user.id)
          );
        }
        if (unchangedStatusIds.length > 0) {
          updates.push(
            supabase
              .from('leads')
              .update({
                linkedin_status: status,
                ...(status === 'not_sent' ? { linkedin_connected_on: null } : {}),
              })
              .in('id', unchangedStatusIds)
              .eq('user_id', user.id)
          );
        }

        if (options?.connectedOnByLeadId) {
          for (const [leadId, connectedOn] of Object.entries(
            options.connectedOnByLeadId
          )) {
            if (!idSet.has(leadId) || !connectedOn) continue;
            updates.push(
              supabase
                .from('leads')
                .update({ linkedin_connected_on: connectedOn })
                .eq('id', leadId)
                .eq('user_id', user.id)
            );
          }
        }

        const results = await Promise.all(updates);
        const firstError = results.find((r) => r.error)?.error;
        if (firstError) {
          setAllLeads(snapshot);
          return { error: firstError.message };
        }
      }

      return { error: null };
    },
    [rawActiveWorkspace, allLeads, leads, user]
  );

  const setLinkedInStatus = useCallback(
    async (
      leadId: string,
      status: LinkedInConnectionStatus,
      options?: { connectedOn?: string }
    ): Promise<{ error: string | null }> => {
      return bulkSetLinkedInStatus([leadId], status, {
        connectedOnByLeadId: options?.connectedOn
          ? { [leadId]: options.connectedOn }
          : undefined,
      });
    },
    [bulkSetLinkedInStatus]
  );

  const loadAllWorkspacesData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !user) return;

    const [cohortsRes, leadsRes] = await Promise.all([
      supabase
        .from('cohorts')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('leads')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

    const cohortRows: CohortRow[] = cohortsRes.data ?? [];
    const leadRows: LeadRow[] = leadsRes.data ?? [];

    const nameMap = new Map<string, string>(
      cohortRows.map((c) => [c.id, c.name])
    );
    const mappedLeads = leadRows.map((row) => mapLeadRow(row, nameMap));
    const mappedCohorts: Cohort[] = cohortRows.map((row) =>
      computeCohortStats(
        {
          id: row.id,
          workspaceId: row.workspace_id,
          name: row.name,
          targetDescription: row.target_description ?? undefined,
          createdAt: row.created_at.slice(0, 10),
          status: 'active',
          totalLeads: 0,
          touch1Count: 0,
          touch2Count: 0,
          touch3Count: 0,
          repliedCount: 0,
          bookedCount: 0,
        },
        mappedLeads
      )
    );

    setAllLeads(mappedLeads);
    setAllCohorts(mappedCohorts);
  }, [user]);

  const allWorkspacesCohorts = useMemo(
    () => allCohorts.map((cohort) => computeCohortStats(cohort, allLeads)),
    [allCohorts, allLeads]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces: enrichedWorkspaces,
        activeWorkspace,
        loading,
        leadsLoading,
        error,
        setActiveWorkspaceId,
        createWorkspace,
        updateWorkspace,
        updateWorkspaceCap,
        deleteWorkspace,
        cadence,
        updateCadence,
        touchTemplates,
        updateTouchTemplates,
        zohoRegion,
        updateZohoRegion,
        linkedinStatuses,
        setLinkedInStatus,
        bulkSetLinkedInStatus,
        createCohort,
        renameCohort,
        deleteCohort,
        appendImportedLeads,
        createLead,
        updateLead,
        bulkUpdateLeads,
        bulkDeleteLeads,
        refreshWorkspaceData,
        loadAllWorkspacesData,
        cohorts,
        leads,
        allWorkspacesCohorts,
        allWorkspacesLeads: allLeads,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return (
    <WorkspaceProviderInner key={user?.id ?? 'anon'} user={user}>
      {children}
    </WorkspaceProviderInner>
  );
}
