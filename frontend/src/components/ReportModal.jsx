import { useState } from 'react';
import { apiFetch } from '../lib/api';

export default function ReportModal({ target, onClose }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!target) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please describe the issue.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: {
          targetType: target.type,
          targetId: target.id,
          reason: reason.trim(),
        },
      });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-line bg-surface p-5">
        <h2 className="text-lg font-semibold text-ink">Report {target.type}</h2>
        {target.label && <p className="mt-1 truncate text-xs text-muted">{target.label}</p>}

        {done ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-accent">Report submitted. An admin will review it.</p>
            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-white hover:bg-accent-hover"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            <textarea
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for reporting (spam, harassment, scam, etc.)"
              className="w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
              autoFocus
            />
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
            <div className="flex justify-end gap-2">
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
                className="rounded-lg bg-red-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
