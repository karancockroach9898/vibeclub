import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { Button, Modal, Textarea } from './ui';

export default function ReportModal({ target, onClose }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
    <Modal open={Boolean(target)} onClose={onClose} titleId="report-modal-title" showCloseButton>
      <h2 id="report-modal-title" className="text-lg font-bold tracking-tight text-ink">Report {target?.type}</h2>
      {target?.label && <p className="mt-1 truncate text-xs text-muted">{target.label}</p>}

      {done ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm font-medium text-success">Report submitted. An admin will review it.</p>
          <div className="flex justify-end"><Button onClick={onClose}>Close</Button></div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <Textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for reporting (spam, harassment, scam, etc.)"
            invalid={Boolean(error)}
            autoFocus
          />
          {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="danger" loading={submitting}>
              {submitting ? 'Submitting…' : 'Submit report'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
