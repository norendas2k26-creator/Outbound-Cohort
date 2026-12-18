import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CreditCard,
  ExternalLink,
  Loader2,
  Mail,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/authStore';
import { useWorkspace, type CadenceSettings } from '../context/workspaceStore';
import {
  DEFAULT_TOUCH_TEMPLATES,
  TEMPLATE_VARIABLES,
  ZOHO_REGION_OPTIONS,
  type TouchStep,
  type TouchTemplates,
  type ZohoRegion,
} from '../lib/emailTemplates';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Workspace } from '../types/outbound';

function WorkspaceGeneralForm({
  workspace,
  onSave,
}: {
  workspace: Workspace;
  onSave: (
    workspaceId: string,
    patch: { name?: string; dailySendCap?: number }
  ) => Promise<{ error: string | null }>;
}) {
  const [nameInput, setNameInput] = useState(workspace.name);
  const [capInput, setCapInput] = useState(String(workspace.dailySendCap));
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsedCap = Number.parseInt(capInput, 10);
    if (Number.isNaN(parsedCap) || parsedCap < 1) {
      setError('Daily send cap must be at least 1.');
      return;
    }

    setSaving(true);
    const res = await onSave(workspace.id, {
      name: nameInput,
      dailySendCap: parsedCap,
    });
    setSaving(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-zinc-200 rounded-lg p-4 space-y-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-zinc-900">
          Workspace Settings
        </h3>
        <span className="text-[11px] text-zinc-500">
          {isSupabaseConfigured ? 'Synced to Supabase' : 'Local demo store'}
        </span>
      </div>

      {error && (
        <div className="flex items-start gap-2 px-2.5 py-2 rounded bg-rose-50 border border-rose-200 text-[12px] text-rose-700">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="ws-name"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Workspace Name
          </label>
          <input
            id="ws-name"
            type="text"
            required
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-400"
          />
        </div>

        <div>
          <label
            htmlFor="daily-cap"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Daily Send Cap
          </label>
          <input
            id="daily-cap"
            type="number"
            min={1}
            max={500}
            required
            value={capInput}
            onChange={(e) => setCapInput(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-3">
        {saved && (
          <span className="text-[11px] text-emerald-700 font-medium">
            Workspace saved
          </span>
        )}
        <button
          type="submit"
          disabled={saving}
          className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Save Workspace</span>
        </button>
      </div>
    </form>
  );
}

function CadenceForm({
  workspaceId,
  cadence,
  onSave,
}: {
  workspaceId: string;
  cadence: CadenceSettings;
  onSave: (workspaceId: string, next: CadenceSettings) => void;
}) {
  const [t1ToT2, setT1ToT2] = useState(String(cadence.touch1ToTouch2Days));
  const [t2ToT3, setT2ToT3] = useState(String(cadence.touch2ToTouch3Days));
  const [saved, setSaved] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const d1 = Number.parseInt(t1ToT2, 10);
    const d2 = Number.parseInt(t2ToT3, 10);
    onSave(workspaceId, {
      touch1ToTouch2Days: Number.isNaN(d1) ? 3 : d1,
      touch2ToTouch3Days: Number.isNaN(d2) ? 4 : d2,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-zinc-200 rounded-lg p-4 space-y-4"
    >
      <div>
        <h3 className="text-[13px] font-semibold text-zinc-900">
          Follow-up Cadence Defaults
        </h3>
        <p className="text-[11px] text-zinc-500">
          Controls automatic follow-up dates when marking touches sent in Daily
          Queue.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="cadence-t1-t2"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Touch 1 &rarr; Touch 2 (days)
          </label>
          <input
            id="cadence-t1-t2"
            type="number"
            min={1}
            max={30}
            required
            value={t1ToT2}
            onChange={(e) => setT1ToT2(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md tabular-nums focus:outline-none focus:border-zinc-400"
          />
        </div>
        <div>
          <label
            htmlFor="cadence-t2-t3"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Touch 2 &rarr; Touch 3 (days)
          </label>
          <input
            id="cadence-t2-t3"
            type="number"
            min={1}
            max={30}
            required
            value={t2ToT3}
            onChange={(e) => setT2ToT3(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md tabular-nums focus:outline-none focus:border-zinc-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-3">
        {saved && (
          <span className="text-[11px] text-emerald-700 font-medium">
            Cadence saved
          </span>
        )}
        <button
          type="submit"
          className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium"
        >
          Save Cadence
        </button>
      </div>
    </form>
  );
}

function TouchTemplatesForm({
  workspaceId,
  templates,
  zohoRegion,
  onSaveTemplates,
  onSaveRegion,
}: {
  workspaceId: string;
  templates: TouchTemplates;
  zohoRegion: ZohoRegion;
  onSaveTemplates: (workspaceId: string, next: TouchTemplates) => void;
  onSaveRegion: (workspaceId: string, region: ZohoRegion) => void;
}) {
  const [activeTouch, setActiveTouch] = useState<TouchStep>('touch1');
  const [draft, setDraft] = useState<TouchTemplates>(templates);
  const [region, setRegion] = useState<ZohoRegion>(zohoRegion);
  const [saved, setSaved] = useState(false);

  const current = draft[activeTouch];

  const handleFieldChange = (field: 'subject' | 'body', value: string) => {
    setDraft((prev) => ({
      ...prev,
      [activeTouch]: {
        ...prev[activeTouch],
        [field]: value,
      },
    }));
  };

  const handleInsertVariable = (token: string) => {
    setDraft((prev) => ({
      ...prev,
      [activeTouch]: {
        ...prev[activeTouch],
        body: prev[activeTouch].body
          ? `${prev[activeTouch].body}${prev[activeTouch].body.endsWith(' ') || prev[activeTouch].body.endsWith('\n') ? '' : ' '}${token}`
          : token,
      },
    }));
  };

  const handleReset = () => {
    setDraft(DEFAULT_TOUCH_TEMPLATES);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSaveTemplates(workspaceId, draft);
    onSaveRegion(workspaceId, region);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-zinc-200 rounded-lg p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold text-zinc-900">
            Touch 1–3 Email Templates &amp; Zoho Mail
          </h3>
          <p className="text-[11px] text-zinc-500">
            Customize templates used by the Daily Queue composer and select your
            Zoho Webmail region.
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-600"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div className="max-w-xs">
        <label
          htmlFor="zoho-region"
          className="block text-[11px] font-medium text-zinc-600 mb-1"
        >
          Zoho Mail Region
        </label>
        <select
          id="zoho-region"
          value={region}
          onChange={(e) => setRegion(e.target.value as ZohoRegion)}
          className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
        >
          {ZOHO_REGION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1 border-b border-zinc-200">
        {(
          [
            { id: 'touch1', label: 'Touch 1' },
            { id: 'touch2', label: 'Touch 2' },
            { id: 'touch3', label: 'Touch 3' },
          ] as const
        ).map((tab) => {
          const selected = activeTouch === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTouch(tab.id)}
              className={`px-3 py-1.5 text-[12px] font-medium border-b-2 -mb-px transition-colors ${
                selected
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3">
        <div>
          <label
            htmlFor="template-subject"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Subject
          </label>
          <input
            id="template-subject"
            type="text"
            required
            value={current.subject}
            onChange={(e) => handleFieldChange('subject', e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 focus:outline-none focus:border-zinc-400"
          />
        </div>

        <div>
          <label
            htmlFor="template-body"
            className="block text-[11px] font-medium text-zinc-600 mb-1"
          >
            Body
          </label>
          <textarea
            id="template-body"
            rows={6}
            required
            value={current.body}
            onChange={(e) => handleFieldChange('body', e.target.value)}
            className="w-full px-2.5 py-2 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 leading-relaxed focus:outline-none focus:border-zinc-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-500 mr-1">Insert variable:</span>
          {TEMPLATE_VARIABLES.map((v) => (
            <button
              key={v.token}
              type="button"
              title={v.description}
              onClick={() => handleInsertVariable(v.token)}
              className="px-2 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200/80 text-[11px] font-mono text-zinc-700 transition-colors"
            >
              {v.token}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-100 flex items-center justify-end gap-3">
        {saved && (
          <span className="text-[11px] text-emerald-700 font-medium">
            Templates saved
          </span>
        )}
        <button
          type="submit"
          className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium"
        >
          Save Templates
        </button>
      </div>
    </form>
  );
}

function DeleteWorkspaceCard({
  workspace,
  canDelete,
  cohortCount,
  leadCount,
  onDelete,
}: {
  workspace: Workspace;
  canDelete: boolean;
  cohortCount: number;
  leadCount: number;
  onDelete: (workspaceId: string) => Promise<{ error: string | null }>;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmInput, setConfirmInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameMatches = confirmInput.trim() === workspace.name;

  const handleDelete = async () => {
    if (!canDelete || !nameMatches) return;
    setDeleting(true);
    setError(null);
    const res = await onDelete(workspace.id);
    setDeleting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setConfirmOpen(false);
    setConfirmInput('');
  };

  return (
    <div className="bg-white border border-rose-200 rounded-lg p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[13px] font-semibold text-rose-900">
            Danger Zone — Delete Workspace
          </h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            Permanently delete <span className="font-medium text-zinc-800">{workspace.name}</span>{' '}
            along with its {cohortCount} {cohortCount === 1 ? 'cohort' : 'cohorts'} and{' '}
            {leadCount} {leadCount === 1 ? 'lead' : 'leads'}.
          </p>
        </div>

        {!confirmOpen && (
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => {
              setError(null);
              setConfirmInput('');
              setConfirmOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[12px] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Workspace</span>
          </button>
        )}
      </div>

      {!canDelete && (
        <p className="text-[11px] text-zinc-500">
          You must keep at least one workspace. Create another workspace before
          deleting this one.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-2.5 py-2 rounded bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {confirmOpen && canDelete && (
        <div className="pt-3 border-t border-rose-100 space-y-3">
          <div>
            <label
              htmlFor="confirm-delete-workspace"
              className="block text-[11px] font-medium text-zinc-700 mb-1"
            >
              Type <span className="font-mono font-semibold text-zinc-900">{workspace.name}</span> to confirm deletion
            </label>
            <input
              id="confirm-delete-workspace"
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={workspace.name}
              className="w-full max-w-sm px-2.5 py-1.5 text-[12px] bg-white border border-rose-200 rounded-md focus:outline-none focus:border-rose-400"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!nameMatches || deleting}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>Permanently Delete Workspace</span>
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setConfirmOpen(false);
                setConfirmInput('');
                setError(null);
              }}
              className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsPage() {
  const { profile } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    cohorts,
    leads,
    cadence,
    touchTemplates,
    zohoRegion,
    updateWorkspace,
    deleteWorkspace,
    updateCadence,
    updateTouchTemplates,
    updateZohoRegion,
  } = useWorkspace();
  const [nowSnapshot] = useState(() => Date.now());

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  const monthlyLink =
    (import.meta.env.VITE_INFINITY_MONTHLY_LINK as string | undefined) || '#';
  const annualLink =
    (import.meta.env.VITE_INFINITY_ANNUAL_LINK as string | undefined) || '#';

  const status = profile?.subscription_status ?? 'trial';
  const trialDays = profile?.trial_ends_at
    ? Math.max(
        0,
        Math.ceil(
          (new Date(profile.trial_ends_at).getTime() - nowSnapshot) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 14;

  const statusLabel =
    status === 'trial'
      ? `Free Trial (${trialDays} ${trialDays === 1 ? 'day' : 'days'} left)`
      : status === 'active'
        ? 'Pro Plan (Active)'
        : status;

  return (
    <div className="space-y-4 max-w-2xl">
      <div>
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
          Settings
        </h2>
        <p className="text-[12px] text-zinc-500">
          Configure {activeWorkspace.name}, follow-up cadence, and billing.
        </p>
      </div>

      <WorkspaceGeneralForm
        key={`ws-${activeWorkspace.id}`}
        workspace={activeWorkspace}
        onSave={updateWorkspace}
      />

      <CadenceForm
        key={`cadence-${activeWorkspace.id}`}
        workspaceId={activeWorkspace.id}
        cadence={cadence}
        onSave={updateCadence}
      />

      <TouchTemplatesForm
        key={`templates-${activeWorkspace.id}`}
        workspaceId={activeWorkspace.id}
        templates={touchTemplates}
        zohoRegion={zohoRegion}
        onSaveTemplates={updateTouchTemplates}
        onSaveRegion={updateZohoRegion}
      />

      {/* Billing Card */}
      <div className="bg-white border border-zinc-200 rounded-lg p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-zinc-500" />
            <div>
              <h3 className="text-[13px] font-semibold text-zinc-900">
                Plan &amp; Billing
              </h3>
              <p className="text-[11px] text-zinc-500">
                Manage your SprintPulse agency subscription.
              </p>
            </div>
          </div>

          <span
            className={`px-2 py-0.5 text-[11px] font-medium rounded border capitalize ${
              status === 'active'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={monthlyLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium transition-colors"
          >
            <span>Upgrade to Pro — $19/mo</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <a
            href={annualLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-900 text-[12px] font-medium transition-colors"
          >
            <span>Annual Plan — $190/yr (Save 2 Months)</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
          </a>
        </div>

        <p className="text-[11px] text-zinc-500 leading-relaxed">
          After paying via Infinity QuickLink, your workspace upgrades
          automatically (or email support with your receipt for instant
          activation).
        </p>

        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px]">
          <a
            href="mailto:support@sprintpulse.io?subject=Agency%20Invoice%20via%20Wire%2FACH"
            className="inline-flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900 hover:underline"
          >
            <Mail className="w-3.5 h-3.5 text-zinc-400" />
            <span>Need an agency invoice via wire/ACH?</span>
          </a>
        </div>
      </div>

      <DeleteWorkspaceCard
        key={`delete-${activeWorkspace.id}`}
        workspace={activeWorkspace}
        canDelete={workspaces.length > 1}
        cohortCount={cohorts.length}
        leadCount={leads.length}
        onDelete={deleteWorkspace}
      />
    </div>
  );
}
