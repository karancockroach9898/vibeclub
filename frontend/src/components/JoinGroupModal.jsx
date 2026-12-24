import { useState } from 'react';
import { apiFetch } from '../lib/api';

export default function JoinGroupModal({ group, onClose, onJoined }) {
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
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-lg">
        <h2 className="text-lg font-semibold text-slate-900">Request to join</h2>
        <p className="mt-1 text-sm text-slate-600">{group.title}</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              1-line intro note (required)
            </label>
            <input
              type="text"
              maxLength={300}
              value={introNote}
              onChange={(e) => setIntroNote(e.target.value)}
              placeholder="e.g., Full-stack dev shipping AI tools, can own the MVP backend."
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              autoFocus
            />
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
