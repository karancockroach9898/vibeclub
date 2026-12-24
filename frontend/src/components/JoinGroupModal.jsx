import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { useToast } from './Toast';

export default function JoinGroupModal({ group, onClose, onJoined }) {
  const showToast = useToast();
  const [introNote, setIntroNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!group) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const note = introNote.trim();
    if (!note) {
      setError('Please write a 1-line intro note.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiFetch(`/api/groups/${group._id}/join`, {
        method: 'POST',
        body: { introNote: note },
      });
      onJoined(group._id);
      showToast('Join request sent.', 'success');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl border border-line bg-surface p-5 pb-safe sm:rounded-2xl">
        <h2 className="text-lg font-semibold text-ink">Request to join</h2>
        <p className="mt-1 text-sm text-muted">{group.title}</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              1-line intro note (required)
            </label>
            <input
              type="text"
              maxLength={300}
              value={introNote}
              onChange={(e) => setIntroNote(e.target.value)}
              placeholder="e.g., Full-stack dev shipping AI tools, can own the MVP backend."
              className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              autoFocus
            />
          </div>
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-sm text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
