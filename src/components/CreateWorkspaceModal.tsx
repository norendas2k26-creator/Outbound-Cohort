import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useWorkspace } from '../context/workspaceStore';

interface CreateWorkspaceModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreateWorkspaceModal({
  open,
  onClose,
}: CreateWorkspaceModalProps) {
  const { createWorkspace } = useWorkspace();
  const [name, setName] = useState('');
  const [dailyCap, setDailyCap] = useState('20');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleClose = () => {
    setName('');
    setDailyCap('20');
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const parsedCap = Number.parseInt(dailyCap, 10);
      const result = await createWorkspace(
        name,
        Number.isNaN(parsedCap) ? 20 : parsedCap
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      handleClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-workspace-title"
    >
      <div className="w-full max-w-sm bg-white border border-zinc-200 rounded-lg shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2
              id="create-workspace-title"
              className="text-[14px] font-semibold text-zinc-900"
            >
              Create Client Workspace
            </h2>
            <p className="text-[11px] text-zinc-500">
              Isolate leads, cohorts, and daily send caps per client.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 px-2.5 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
            >
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="new-workspace-name"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Workspace Name
            </label>
            <input
              id="new-workspace-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Client A — Acme Cloud"
              className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="new-workspace-cap"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Daily Send Cap
            </label>
            <input
              id="new-workspace-cap"
              type="number"
              min={1}
              max={500}
              required
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md tabular-nums focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Workspace</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
