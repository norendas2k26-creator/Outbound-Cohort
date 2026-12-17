import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CreditCard,
  ExternalLink,
  Loader2,
  Mail,
} from 'lucide-react';
import { useAuth } from '../context/authStore';
import { useWorkspace, type CadenceSettings } from '../context/workspaceStore';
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

export function SettingsPage() {
  const { profile } = useAuth();
  const {
    activeWorkspace,
    cadence,
    updateWorkspace,
    updateCadence,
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
    </div>
  );
}
