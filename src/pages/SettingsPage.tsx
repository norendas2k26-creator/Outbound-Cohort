import { useState, type FormEvent } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import { useWorkspace } from '../lib/workspaceContext';
import type { Workspace } from '../types/outbound';

function WorkspaceSettingsForm({
  workspace,
  onSaveCap,
}: {
  workspace: Workspace;
  onSaveCap: (workspaceId: string, cap: number) => void;
}) {
  const [capInput, setCapInput] = useState(String(workspace.dailySendCap));
  const [saved, setSaved] = useState(false);

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number.parseInt(capInput, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onSaveCap(workspace.id, parsed);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-zinc-200 rounded-lg p-4 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
            Workspace Name
          </label>
          <input
            type="text"
            readOnly
            value={workspace.name}
            className="w-full px-2.5 py-1.5 text-[12px] bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
            Sender Email
          </label>
          <input
            type="text"
            readOnly
            value={workspace.senderEmail}
            className="w-full px-2.5 py-1.5 text-[12px] bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            value={capInput}
            onChange={(e) => setCapInput(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-zinc-600 mb-1">
            Timezone
          </label>
          <input
            type="text"
            readOnly
            value={workspace.timezone}
            className="w-full px-2.5 py-1.5 text-[12px] bg-zinc-50 border border-zinc-200 rounded-md text-zinc-700"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-zinc-100 flex items-center justify-between">
        <div className="text-[11px] text-zinc-500">
          Backend:{' '}
          <span className="font-medium text-zinc-700">
            {isSupabaseConfigured
              ? 'Supabase connected'
              : 'In-memory mock store'}
          </span>
        </div>
        <button
          type="submit"
          className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium transition-colors"
        >
          {saved ? 'Saved' : 'Save cap'}
        </button>
      </div>
    </form>
  );
}

export function SettingsPage() {
  const { activeWorkspace, updateWorkspaceCap } = useWorkspace();

  return (
    <div className="space-y-4 max-w-xl">
      <div>
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
          Settings
        </h2>
        <p className="text-[12px] text-zinc-500">
          Workspace limits and isolation settings for {activeWorkspace.name}.
        </p>
      </div>

      <WorkspaceSettingsForm
        key={activeWorkspace.id}
        workspace={activeWorkspace}
        onSaveCap={updateWorkspaceCap}
      />
    </div>
  );
}
