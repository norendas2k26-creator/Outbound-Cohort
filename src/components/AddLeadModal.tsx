import { useState, type FormEvent } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { useWorkspace } from '../context/workspaceStore';

interface AddLeadModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddLeadModal({ open, onClose }: AddLeadModalProps) {
  const { activeWorkspace, cohorts, createLead } = useWorkspace();
  const [fullName, setFullName] = useState('');
  const [cohortId, setCohortId] = useState<string>('');
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [signalNote, setSignalNote] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open || !activeWorkspace) return null;

  const effectiveCohortId =
    cohortId && cohorts.some((c) => c.id === cohortId)
      ? cohortId
      : cohorts[0]?.id ?? '';

  const resetAndClose = () => {
    setFullName('');
    setCompany('');
    setTitle('');
    setEmail('');
    setLinkedinUrl('');
    setSignalNote('');
    setNotes('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await createLead({
        cohortId: effectiveCohortId || null,
        fullName,
        company,
        title,
        email,
        linkedinUrl,
        signalNote,
        notes,
      });

      if (res.error) {
        setError(res.error);
        return;
      }

      resetAndClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-lg shadow-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2
              id="add-lead-title"
              className="text-[14px] font-semibold text-zinc-900"
            >
              Add Lead
            </h2>
            <p className="text-[11px] text-zinc-500">
              Add a lead directly to {activeWorkspace.name} (queued for today).
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-lead-name"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Full Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="add-lead-name"
                type="text"
                required
                autoFocus
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Maya Chen"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="add-lead-cohort"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Cohort
              </label>
              <select
                id="add-lead-cohort"
                value={effectiveCohortId}
                onChange={(e) => setCohortId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              >
                {cohorts.length === 0 ? (
                  <option value="">Unassigned</option>
                ) : (
                  cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-lead-company"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Company
              </label>
              <input
                id="add-lead-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="BuildGrid"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
            <div>
              <label
                htmlFor="add-lead-title"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Title
              </label>
              <input
                id="add-lead-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="CTO"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-lead-email"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                Email
              </label>
              <input
                id="add-lead-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="maya@buildgrid.dev"
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
            <div>
              <label
                htmlFor="add-lead-linkedin"
                className="block text-[11px] font-medium text-zinc-600 mb-1"
              >
                LinkedIn URL
              </label>
              <input
                id="add-lead-linkedin"
                type="text"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="add-lead-signal"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Signal Note
            </label>
            <input
              id="add-lead-signal"
              type="text"
              value={signalNote}
              onChange={(e) => setSignalNote(e.target.value)}
              placeholder="Raised Series A, hiring infra engineers..."
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="add-lead-notes"
              className="block text-[11px] font-medium text-zinc-600 mb-1"
            >
              Notes
            </label>
            <textarea
              id="add-lead-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Context or personalization notes..."
              className="w-full px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={resetAndClose}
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
              <span>Add Lead</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
